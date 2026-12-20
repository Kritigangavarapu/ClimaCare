"""In-memory data & simulation service for ClimaCare.

Reuses the exact statistical formulas from src/ (1981-2023 baseline Z-scores,
exposure factors, resource coverage factors, local + redistribution allocation)
and keys districts by (State, District) to prevent cross-state collisions.
"""

from __future__ import annotations

import ast
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

from .aws_adapter import aws_adapter

COVERAGE_FACTORS: Dict[str, float] = {
    "Blankets": 0.7,
    "Warm Clothing": 1.0,
    "Heating Support": 0.3,
    "Drinking Water": 2.0,
    "Cooling Support": 0.5,
    "ORS": 0.5,
    "Emergency Supplies": 0.5,
    "Shelter Support": 0.3,
    "Rain Protection": 0.5,
}

EVENT_RESOURCES: Dict[str, List[str]] = {
    "Cold": ["Blankets", "Warm Clothing", "Heating Support"],
    "Heat": ["Drinking Water", "Cooling Support", "ORS"],
    "Heavy Rainfall": ["Emergency Supplies", "Shelter Support", "Rain Protection"],
    "Normal": [],
}

RESOURCE_IDS: Dict[str, str] = {
    "Blankets": "blankets",
    "Warm Clothing": "warm_clothing",
    "Heating Support": "heating_support",
    "Drinking Water": "drinking_water",
    "Cooling Support": "cooling_support",
    "ORS": "ors_packets",
    "Emergency Supplies": "emergency_supplies",
    "Shelter Support": "shelter_support",
    "Rain Protection": "rain_protection",
}

MONTH_NAMES = [
    "",
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
]

MONTH_FULL_NAMES = [
    "",
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
]

# Approximate geographic centroids (lat, lon) for all 35 state keys in dataset
STATE_CENTROIDS: Dict[str, Tuple[float, float]] = {
    "ANDHRA_PRADESH": (15.91, 79.74),
    "ARUNACHAL_PRADESH": (28.22, 94.73),
    "ASSAM": (26.20, 92.94),
    "BIHAR": (25.10, 85.31),
    "CHANDIGARH": (30.73, 76.78),
    "CHHATTISGARH": (21.28, 81.87),
    "DADRA_&_NAGAR_HAVELI_&_DAMAN_&_DIU": (20.40, 72.83),
    "DELHI": (28.61, 77.21),
    "DISPUTED_(RAJATHAN_&_GUJARAT)": (24.45, 72.35),
    "GOA": (15.30, 74.12),
    "GUJARAT": (22.26, 71.19),
    "HARYANA": (29.06, 76.09),
    "HIMACHAL_PRADESH": (31.10, 77.17),
    "JAMMU_&_KASHMIR": (33.78, 76.58),
    "JHARKHAND": (23.61, 85.28),
    "KARNATAKA": (15.32, 75.71),
    "KERALA": (10.85, 76.27),
    "LADAKH": (34.15, 77.58),
    "MADHYA_PRADESH": (22.97, 78.66),
    "MAHARASHTRA": (19.75, 75.71),
    "MANIPUR": (24.66, 93.91),
    "MEGHALAYA": (25.47, 91.37),
    "MIZORAM": (23.16, 92.94),
    "NAGALAND": (26.16, 94.56),
    "ODISHA": (20.95, 85.10),
    "PUDUCHERRY": (11.94, 79.81),
    "PUNJAB": (31.15, 75.34),
    "RAJASTHAN": (27.02, 74.22),
    "SIKKIM": (27.53, 88.51),
    "TAMIL_NADU": (11.13, 78.66),
    "TELANGANA": (18.11, 79.02),
    "TRIPURA": (23.94, 91.99),
    "UTTAR_PRADESH": (26.85, 80.95),
    "UTTARAKHAND": (30.07, 79.02),
    "WEST_BENGAL": (22.99, 87.86),
}


def format_name(raw: str) -> str:
    if not raw or str(raw) == "nan":
        return ""
    s = str(raw).replace("_", " ").strip()
    if s.startswith("DISPUTED"):
        return "Disputed (RJ & GJ)"
    if s.startswith("DADRA"):
        return "Dadra & Nagar Haveli & DD"
    return " ".join(w if w in {"&", "DD", "RJ", "GJ"} else w.title() for w in s.split())


def make_key(state: str, district: str) -> str:
    return f"{state}::{district}"


def parse_resources(val: Any) -> List[str]:
    if isinstance(val, list):
        return val
    if not val or pd.isna(val):
        return []
    try:
        parsed = ast.literal_eval(str(val))
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


def explain_trigger(risk: str, event: str, temp_z: float, rain_z: float) -> str:
    if risk == "LOW" or event == "Normal":
        return "Within ±1σ of 1981–2023 historical monthly baseline."
    threshold = "≥ 2.0σ" if risk == "HIGH" else "≥ 1.0σ"
    if event == "Cold":
        return f"Temperature anomaly {temp_z:+.2f}σ (≤ -{threshold[2:]} colder than 1981–2023 avg)."
    if event == "Heat":
        return f"Temperature anomaly {temp_z:+.2f}σ ({threshold} warmer than 1981–2023 avg)."
    if event == "Heavy Rainfall":
        return f"Rainfall anomaly {rain_z:+.2f}σ ({threshold} wetter than 1981–2023 avg)."
    return "Anomaly crossed historical threshold."


class DataService:
    def __init__(self) -> None:
        self.sources: Dict[str, str] = {}
        self.assessments: pd.DataFrame = pd.DataFrame()
        self.priority: pd.DataFrame = pd.DataFrame()
        self.people: pd.DataFrame = pd.DataFrame()
        self.inventory: pd.DataFrame = pd.DataFrame()
        self.allocation: pd.DataFrame = pd.DataFrame()
        self.weather: pd.DataFrame = pd.DataFrame()
        self.baseline_stats: pd.DataFrame = pd.DataFrame()
        self.total_districts: int = 0
        self.matched_districts: int = 0
        self.unmatched_districts: int = 0
        self._load_all()

    def _read_csv(self, filename: str) -> pd.DataFrame:
        buf, source = aws_adapter.open_csv(filename)
        self.sources[filename] = source
        return pd.read_csv(buf)

    def _load_all(self) -> None:
        assessments = self._read_csv("WinterAid_2024_assessments.csv")
        priority = self._read_csv("WinterAid_district_priority.csv")
        people = self._read_csv("WinterAid_people_at_risk.csv")
        inventory = self._read_csv("resources.csv")
        allocation = self._read_csv("WinterAid_allocation.csv")
        weather = self._read_csv("WinterAid_weather_prepared.csv")

        # Keep clean composite keys
        priority["District_Key"] = priority.apply(
            lambda r: make_key(r["State"], r["District"]), axis=1
        )
        priority["District_Label"] = priority["District"].apply(format_name)
        priority["State_Label"] = priority["State"].apply(format_name)
        priority = priority.sort_values(
            ["Priority_Score", "High_Risk_Events", "State", "District"],
            ascending=[False, False, True, True],
        ).reset_index(drop=True)
        priority["Rank"] = priority.index + 1

        # Compute exact 1981-2023 baselines & std devs (matching src/risk_logic.py)
        hist = weather[weather["Year"] <= 2023]
        stats = (
            hist.groupby(["ID", "Month"])
            .agg(
                Hist_Mean_Temp=("Mean_Temperature", "mean"),
                Hist_Std_Temp=("Mean_Temperature", "std"),
                Hist_Mean_Rain=("Rainfall", "mean"),
                Hist_Std_Rain=("Rainfall", "std"),
            )
            .reset_index()
        )
        self.baseline_stats = stats

        # Enrich 2024 weather with Z-scores
        w24 = weather[weather["Year"] == 2024].merge(stats, on=["ID", "Month"], how="left")
        w24["Temperature_Z_Score"] = (
            (w24["Mean_Temperature"] - w24["Hist_Mean_Temp"])
            / w24["Hist_Std_Temp"].replace(0, np.nan)
        ).fillna(0.0)
        w24["Rainfall_Z_Score"] = (
            (w24["Rainfall"] - w24["Hist_Mean_Rain"])
            / w24["Hist_Std_Rain"].replace(0, np.nan)
        ).fillna(0.0)

        w24_lookup = w24[
            [
                "District",
                "STATE",
                "Month",
                "ID",
                "Mean_Temperature",
                "Min_Temperature",
                "Max_Temperature",
                "Rainfall",
                "Hist_Mean_Temp",
                "Hist_Std_Temp",
                "Hist_Mean_Rain",
                "Hist_Std_Rain",
                "Temperature_Z_Score",
                "Rainfall_Z_Score",
            ]
        ].rename(columns={"STATE": "State"})

        # Build enriched people/assessments table
        people_enriched = people.merge(
            w24_lookup, on=["District", "State", "Month"], how="left"
        )
        people_enriched["District_Key"] = people_enriched.apply(
            lambda r: make_key(r["State"], r["District"]), axis=1
        )
        people_enriched["District_Label"] = people_enriched["District"].apply(format_name)
        people_enriched["State_Label"] = people_enriched["State"].apply(format_name)
        people_enriched["Resources_List"] = people_enriched["Resources"].apply(parse_resources)
        people_enriched["Population_Matched"] = people_enriched["District Population"].notna()
        people_enriched["Temperature_Z_Score"] = people_enriched["Temperature_Z_Score"].fillna(0.0)
        people_enriched["Rainfall_Z_Score"] = people_enriched["Rainfall_Z_Score"].fillna(0.0)
        people_enriched["Reason"] = people_enriched.apply(
            lambda r: explain_trigger(
                r["Risk"],
                r["Event"],
                float(r["Temperature_Z_Score"]),
                float(r["Rainfall_Z_Score"]),
            ),
            axis=1,
        )

        # Merge priority score onto people_enriched for quick sorting
        prio_cols = priority[["District_Key", "Priority_Score", "Priority_Index", "Rank"]]
        people_enriched = people_enriched.merge(prio_cols, on="District_Key", how="left")

        # Enrich priority with population info & peak exposure
        pop_by_dk = (
            people_enriched.groupby("District_Key", as_index=False)
            .agg(
                District_Population=("District Population", "first"),
                Peak_People_At_Risk=("Estimated_People_At_Risk", "max"),
                Person_Months_At_Risk=("Estimated_People_At_Risk", "sum"),
                Population_Matched=("Population_Matched", "first"),
            )
        )
        priority = priority.merge(pop_by_dk, on="District_Key", how="left")

        # Allocation enrichment
        allocation["District_Key"] = allocation.apply(
            lambda r: make_key(r["State"], r["District"]), axis=1
        )
        allocation["District_Label"] = allocation["District"].apply(format_name)
        allocation["State_Label"] = allocation["State"].apply(format_name)
        allocation = allocation.merge(
            priority[["District_Key", "Priority_Score", "Rank"]],
            on="District_Key",
            how="left",
        )
        allocation["Priority_Score"] = allocation["Priority_Score"].fillna(0)

        # Clean inventory aggregate
        inventory_agg = (
            inventory.groupby(["District", "State", "Resource"], as_index=False)["Available_Quantity"]
            .sum()
        )

        # Store trimmed weather columns for fast 44-year district history lookup
        self.weather = weather[
            [
                "ID",
                "District",
                "STATE",
                "Year",
                "Month",
                "Mean_Temperature",
                "Min_Temperature",
                "Max_Temperature",
                "Rainfall",
                "Historical_Avg_Temperature",
                "Historical_Avg_Rainfall",
            ]
        ].rename(columns={"STATE": "State"})

        self.assessments = assessments
        self.priority = priority
        self.people = people_enriched
        self.inventory = inventory_agg
        self.allocation = allocation

        self.total_districts = int(priority["District_Key"].nunique())
        self.matched_districts = int(priority["Population_Matched"].sum())
        self.unmatched_districts = self.total_districts - self.matched_districts

    def get_meta(self) -> Dict[str, Any]:
        states = (
            self.priority[["State", "State_Label"]]
            .drop_duplicates()
            .sort_values("State_Label")
            .to_dict(orient="records")
        )
        resources = sorted(self.allocation["Resource"].unique().tolist())
        return {
            "brand": "ClimaCare",
            "tagline": "Every Season. Every Condition. Every You.",
            "year": 2024,
            "historical_span": "1981–2023",
            "total_districts": self.total_districts,
            "matched_districts": self.matched_districts,
            "unmatched_districts": self.unmatched_districts,
            "states_count": len(states),
            "states": [{"key": s["State"], "label": s["State_Label"]} for s in states],
            "resources": resources,
            "events": ["Cold", "Heat", "Heavy Rainfall", "Normal"],
            "risk_levels": ["HIGH", "MEDIUM", "LOW"],
            "months": [
                {"num": m, "short": MONTH_NAMES[m], "full": MONTH_FULL_NAMES[m]}
                for m in range(1, 13)
            ],
            "coverage_factors": COVERAGE_FACTORS,
            "event_resources": EVENT_RESOURCES,
            "aws": aws_adapter.get_status(),
            "sources": {k: ("s3" if v.startswith("s3://") else "local") for k, v in self.sources.items()},
        }

    def _filter_people(
        self,
        state: Optional[str] = None,
        month: Optional[int] = None,
        risk: Optional[str] = None,
        event: Optional[str] = None,
    ) -> pd.DataFrame:
        df = self.people
        if state:
            states = [s.strip() for s in state.split(",") if s.strip()]
            if states:
                df = df[df["State"].isin(states)]
        if month is not None:
            df = df[df["Month"] == month]
        if risk:
            risks = [r.strip().upper() for r in risk.split(",") if r.strip()]
            if risks:
                df = df[df["Risk"].isin(risks)]
        if event:
            events = [e.strip() for e in event.split(",") if e.strip()]
            if events:
                df = df[df["Event"].isin(events)]
        return df

    def get_overview(
        self,
        state: Optional[str] = None,
        month: Optional[int] = None,
        risk: Optional[str] = None,
        event: Optional[str] = None,
    ) -> Dict[str, Any]:
        # Monthly seasonality respects state, risk, event (keeps all 12 months visible)
        season_df = self._filter_people(state=state, month=None, risk=risk, event=event)
        df = self._filter_people(state=state, month=month, risk=risk, event=event)

        alloc_df = self.allocation
        if state:
            states = [s.strip() for s in state.split(",") if s.strip()]
            if states:
                alloc_df = alloc_df[alloc_df["State"].isin(states)]
        if risk:
            risks = [r.strip().upper() for r in risk.split(",") if r.strip()]
            if risks:
                alloc_df = alloc_df[alloc_df["Risk"].isin(risks)]
        if event:
            events = [e.strip() for e in event.split(",") if e.strip()]
            if events:
                alloc_df = alloc_df[alloc_df["Event"].isin(events)]

        high_count = int((df["Risk"] == "HIGH").sum())
        medium_count = int((df["Risk"] == "MEDIUM").sum())
        low_count = int((df["Risk"] == "LOW").sum())

        peak_people = int(df.groupby("District_Key")["Estimated_People_At_Risk"].max().sum()) if len(df) else 0
        person_months = int(df["Estimated_People_At_Risk"].sum()) if len(df) else 0

        total_req = float(alloc_df["Required_Quantity"].sum())
        total_alloc = float(alloc_df["Allocated_Quantity"].sum())
        total_redist = float(alloc_df["Redistributed_Quantity"].sum())
        coverage_pct = round(total_alloc / total_req * 100, 2) if total_req > 0 else 0.0

        # Peak risk month across seasonality slice
        month_rows = []
        peak_month_num = 1
        peak_month_high = -1
        for m in range(1, 13):
            mdf = season_df[season_df["Month"] == m]
            h = int((mdf["Risk"] == "HIGH").sum())
            med = int((mdf["Risk"] == "MEDIUM").sum())
            lo = int((mdf["Risk"] == "LOW").sum())
            cold = int((mdf["Event"] == "Cold").sum())
            heat = int((mdf["Event"] == "Heat").sum())
            rain = int((mdf["Event"] == "Heavy Rainfall").sum())
            if h > peak_month_high:
                peak_month_high = h
                peak_month_num = m
            month_rows.append(
                {
                    "month": m,
                    "label": MONTH_NAMES[m],
                    "full_label": MONTH_FULL_NAMES[m],
                    "high": h,
                    "medium": med,
                    "low": lo,
                    "cold": cold,
                    "heat": heat,
                    "heavy_rainfall": rain,
                    "people_at_risk": int(mdf["Estimated_People_At_Risk"].sum()),
                }
            )

        # Event breakdown
        event_counts = df["Event"].value_counts().to_dict()
        events_breakdown = [
            {"event": ev, "count": int(event_counts.get(ev, 0))}
            for ev in ["Heat", "Heavy Rainfall", "Cold", "Normal"]
        ]

        # Filtered priority district leaderboard
        prio_df = self.priority
        if state:
            states = [s.strip() for s in state.split(",") if s.strip()]
            if states:
                prio_df = prio_df[prio_df["State"].isin(states)]

        if month is not None or risk or event:
            active_keys = df[df["Risk"] != "LOW"]["District_Key"].unique()
            if len(active_keys) > 0:
                slice_scores = (
                    df.groupby("District_Key", as_index=False)
                    .agg(
                        Slice_Score=("Priority", "sum"),
                        Slice_High=("Risk", lambda x: int((x == "HIGH").sum())),
                        Slice_Med=("Risk", lambda x: int((x == "MEDIUM").sum())),
                        Slice_Event=("Event", lambda x: x.mode().iloc[0] if len(x) else "Normal"),
                    )
                )
                top_src = prio_df.merge(slice_scores, on="District_Key", how="inner")
                top_src = top_src.sort_values(
                    ["Slice_Score", "Slice_High", "Priority_Score"], ascending=False
                ).head(10)
            else:
                top_src = prio_df.head(10).copy()
                top_src["Slice_Event"] = ""
        else:
            top_src = prio_df.head(10).copy()
            # Find dominant non-normal event per district
            dom_ev = (
                self.people[self.people["Event"] != "Normal"]
                .groupby("District_Key")["Event"]
                .agg(lambda x: x.mode().iloc[0] if len(x) else "Normal")
            )
            top_src["Slice_Event"] = top_src["District_Key"].map(dom_ev).fillna("Normal")

        top_districts = []
        for _, r in top_src.iterrows():
            top_districts.append(
                {
                    "district_key": r["District_Key"],
                    "district": r["District"],
                    "district_label": r["District_Label"],
                    "state": r["State"],
                    "state_label": r["State_Label"],
                    "rank": int(r["Rank"]),
                    "high_risk_events": int(r["High_Risk_Events"]),
                    "medium_risk_events": int(r["Medium_Risk_Events"]),
                    "priority_score": int(r["Priority_Score"]),
                    "priority_index": round(float(r["Priority_Index"]), 1),
                    "peak_people_at_risk": int(r["Peak_People_At_Risk"]) if pd.notna(r["Peak_People_At_Risk"]) else 0,
                    "population_matched": bool(r["Population_Matched"]),
                    "dominant_event": str(r.get("Slice_Event", "Normal")),
                }
            )

        # State-level bubbles for the offline-safe India Risk Map
        state_grp = (
            df.groupby(["State", "State_Label"], as_index=False)
            .agg(
                high=("Risk", lambda x: int((x == "HIGH").sum())),
                medium=("Risk", lambda x: int((x == "MEDIUM").sum())),
                low=("Risk", lambda x: int((x == "LOW").sum())),
                priority_sum=("Priority", "sum"),
                districts=("District_Key", "nunique"),
                dominant_event=("Event", lambda x: x[x != "Normal"].mode().iloc[0] if (x != "Normal").any() else "Normal"),
            )
        )
        # Attach peak unique people per state
        state_peak = (
            df.groupby(["State", "District_Key"])["Estimated_People_At_Risk"]
            .max()
            .groupby("State")
            .sum()
        )
        state_alloc = (
            self.allocation.groupby("State", as_index=False)
            .agg(req=("Required_Quantity", "sum"), alloc=("Allocated_Quantity", "sum"))
        )
        state_alloc_map = {
            r["State"]: (round(float(r["alloc"]) / float(r["req"]) * 100, 2) if r["req"] > 0 else 0.0)
            for _, r in state_alloc.iterrows()
        }
        state_dist_counts = self.priority.groupby("State")["District_Key"].nunique().to_dict()
        state_matched_counts = self.priority.groupby("State")["Population_Matched"].sum().to_dict()

        map_states = []
        max_state_prio = float(state_grp["priority_sum"].max()) if len(state_grp) else 1.0
        for _, r in state_grp.iterrows():
            st = r["State"]
            lat, lon = STATE_CENTROIDS.get(st, (22.5, 79.0))
            map_states.append(
                {
                    "state": st,
                    "state_label": r["State_Label"],
                    "lat": lat,
                    "lon": lon,
                    "high": int(r["high"]),
                    "medium": int(r["medium"]),
                    "low": int(r["low"]),
                    "priority_score": int(r["priority_sum"]),
                    "intensity": round(float(r["priority_sum"]) / max(max_state_prio, 1.0), 3),
                    "districts": int(state_dist_counts.get(st, r["districts"])),
                    "matched_districts": int(state_matched_counts.get(st, 0)),
                    "peak_people_at_risk": int(state_peak.get(st, 0)),
                    "allocation_pct": state_alloc_map.get(st, 0.0),
                    "dominant_event": str(r["dominant_event"]),
                }
            )

        matched_in_scope = int(prio_df["Population_Matched"].sum())
        total_in_scope = int(prio_df["District_Key"].nunique())

        return {
            "kpis": {
                "high_risk_alerts": high_count,
                "medium_risk_alerts": medium_count,
                "low_risk_alerts": low_count,
                "peak_people_at_risk": peak_people,
                "person_months_at_risk": person_months,
                "peak_month": {
                    "num": peak_month_num,
                    "label": MONTH_NAMES[peak_month_num],
                    "full_label": MONTH_FULL_NAMES[peak_month_num],
                    "high_alerts": max(peak_month_high, 0),
                },
                "allocation_pct": coverage_pct,
                "total_required": int(round(total_req)),
                "total_allocated": int(round(total_alloc)),
                "total_redistributed": int(round(total_redist)),
                "matched_districts": matched_in_scope,
                "total_districts": total_in_scope,
            },
            "monthly": month_rows,
            "risk_distribution": [
                {"risk": "HIGH", "count": high_count},
                {"risk": "MEDIUM", "count": medium_count},
                {"risk": "LOW", "count": low_count},
            ],
            "events_breakdown": events_breakdown,
            "top_districts": top_districts,
            "map_states": sorted(map_states, key=lambda x: x["priority_score"], reverse=True),
        }

    def get_assessments(
        self,
        state: Optional[str] = None,
        month: Optional[int] = None,
        risk: Optional[str] = None,
        event: Optional[str] = None,
        search: Optional[str] = None,
        sort_by: str = "priority",
        sort_dir: str = "desc",
        page: int = 1,
        page_size: int = 25,
    ) -> Dict[str, Any]:
        df = self._filter_people(state=state, month=month, risk=risk, event=event)
        if search:
            q = search.strip().lower()
            mask = (
                df["District_Label"].str.lower().str.contains(q, na=False)
                | df["State_Label"].str.lower().str.contains(q, na=False)
                | df["Resources"].astype(str).str.lower().str.contains(q, na=False)
            )
            df = df[mask]

        sort_map = {
            "priority": ["Priority", "Priority_Score", "Estimated_People_At_Risk"],
            "district": ["District_Label", "State_Label", "Month"],
            "month": ["Month", "Priority", "District_Label"],
            "people": ["Estimated_People_At_Risk", "Priority"],
            "temp_z": ["Temperature_Z_Score"],
            "rain_z": ["Rainfall_Z_Score"],
        }
        cols = sort_map.get(sort_by, ["Priority", "Priority_Score"])
        asc = sort_dir.lower() == "asc"
        df = df.sort_values(cols, ascending=[asc] * len(cols))

        total = len(df)
        start = max(page - 1, 0) * page_size
        slice_df = df.iloc[start : start + page_size]

        items = []
        for _, r in slice_df.iterrows():
            items.append(
                {
                    "district_key": r["District_Key"],
                    "district": r["District"],
                    "district_label": r["District_Label"],
                    "state": r["State"],
                    "state_label": r["State_Label"],
                    "month": int(r["Month"]),
                    "month_label": MONTH_NAMES[int(r["Month"])],
                    "risk": r["Risk"],
                    "event": r["Event"],
                    "priority": int(r["Priority"]),
                    "priority_score": int(r["Priority_Score"]) if pd.notna(r["Priority_Score"]) else 0,
                    "resources": r["Resources_List"],
                    "est_people_at_risk": int(r["Estimated_People_At_Risk"]),
                    "population_matched": bool(r["Population_Matched"]),
                    "mean_temp": round(float(r["Mean_Temperature"]), 2) if pd.notna(r.get("Mean_Temperature")) else None,
                    "hist_temp": round(float(r["Hist_Mean_Temp"]), 2) if pd.notna(r.get("Hist_Mean_Temp")) else None,
                    "temp_z": round(float(r["Temperature_Z_Score"]), 2),
                    "rainfall": round(float(r["Rainfall"]), 2) if pd.notna(r.get("Rainfall")) else None,
                    "hist_rain": round(float(r["Hist_Mean_Rain"]), 2) if pd.notna(r.get("Hist_Mean_Rain")) else None,
                    "rain_z": round(float(r["Rainfall_Z_Score"]), 2),
                    "reason": r["Reason"],
                }
            )

        return {
            "total": int(total),
            "page": page,
            "page_size": page_size,
            "summary": {
                "high": int((df["Risk"] == "HIGH").sum()),
                "medium": int((df["Risk"] == "MEDIUM").sum()),
                "low": int((df["Risk"] == "LOW").sum()),
                "cold": int((df["Event"] == "Cold").sum()),
                "heat": int((df["Event"] == "Heat").sum()),
                "heavy_rainfall": int((df["Event"] == "Heavy Rainfall").sum()),
            },
            "items": items,
        }

    def export_assessments_csv(
        self,
        state: Optional[str] = None,
        month: Optional[int] = None,
        risk: Optional[str] = None,
        event: Optional[str] = None,
        search: Optional[str] = None,
    ) -> bytes:
        df = self._filter_people(state=state, month=month, risk=risk, event=event)
        if search:
            q = search.strip().lower()
            df = df[
                df["District_Label"].str.lower().str.contains(q, na=False)
                | df["State_Label"].str.lower().str.contains(q, na=False)
            ]
        cols = [
            "District",
            "State",
            "Year",
            "Month",
            "Risk",
            "Event",
            "Priority",
            "Temperature_Z_Score",
            "Rainfall_Z_Score",
            "Estimated_People_At_Risk",
            "Resources",
            "Reason",
        ]
        return df[cols].to_csv(index=False).encode("utf-8")

    def get_allocations(
        self,
        state: Optional[str] = None,
        resource: Optional[str] = None,
        risk: Optional[str] = None,
        event: Optional[str] = None,
        search: Optional[str] = None,
        sort_by: str = "unmet",
        sort_dir: str = "desc",
        page: int = 1,
        page_size: int = 25,
    ) -> Dict[str, Any]:
        df = self.allocation
        if state:
            states = [s.strip() for s in state.split(",") if s.strip()]
            if states:
                df = df[df["State"].isin(states)]
        if resource:
            resources = [r.strip() for r in resource.split(",") if r.strip()]
            if resources:
                df = df[df["Resource"].isin(resources)]
        if risk:
            risks = [r.strip().upper() for r in risk.split(",") if r.strip()]
            if risks:
                df = df[df["Risk"].isin(risks)]
        if event:
            events = [e.strip() for e in event.split(",") if e.strip()]
            if events:
                df = df[df["Event"].isin(events)]
        if search:
            q = search.strip().lower()
            df = df[
                df["District_Label"].str.lower().str.contains(q, na=False)
                | df["State_Label"].str.lower().str.contains(q, na=False)
                | df["Resource"].str.lower().str.contains(q, na=False)
            ]

        total_req = float(df["Required_Quantity"].sum())
        total_local = float(df["Local_Allocated"].sum())
        total_redist = float(df["Redistributed_Quantity"].sum())
        total_alloc = float(df["Allocated_Quantity"].sum())
        total_unmet = float(df["Unmet_Quantity"].sum())
        cov_pct = round(total_alloc / total_req * 100, 2) if total_req > 0 else 0.0

        # By resource breakdown
        by_res_df = (
            df.groupby("Resource", as_index=False)
            .agg(
                required=("Required_Quantity", "sum"),
                local_allocated=("Local_Allocated", "sum"),
                redistributed=("Redistributed_Quantity", "sum"),
                allocated=("Allocated_Quantity", "sum"),
                unmet=("Unmet_Quantity", "sum"),
            )
            .sort_values("required", ascending=False)
        )
        by_resource = []
        for _, r in by_res_df.iterrows():
            req = float(r["required"])
            alloc = float(r["allocated"])
            by_resource.append(
                {
                    "resource": r["Resource"],
                    "required": int(round(req)),
                    "local_allocated": int(round(r["local_allocated"])),
                    "redistributed": int(round(r["redistributed"])),
                    "allocated": int(round(alloc)),
                    "unmet": int(round(r["unmet"])),
                    "coverage_pct": round(alloc / req * 100, 2) if req > 0 else 0.0,
                }
            )

        # By state matrix (top 12 by unmet)
        by_state_df = (
            df.groupby(["State", "State_Label"], as_index=False)
            .agg(
                required=("Required_Quantity", "sum"),
                local_allocated=("Local_Allocated", "sum"),
                redistributed=("Redistributed_Quantity", "sum"),
                allocated=("Allocated_Quantity", "sum"),
                unmet=("Unmet_Quantity", "sum"),
            )
            .sort_values("unmet", ascending=False)
            .head(15)
        )
        by_state = []
        for _, r in by_state_df.iterrows():
            req = float(r["required"])
            alloc = float(r["allocated"])
            by_state.append(
                {
                    "state": r["State"],
                    "state_label": r["State_Label"],
                    "required": int(round(req)),
                    "local_allocated": int(round(r["local_allocated"])),
                    "redistributed": int(round(r["redistributed"])),
                    "allocated": int(round(alloc)),
                    "unmet": int(round(r["unmet"])),
                    "coverage_pct": round(alloc / req * 100, 2) if req > 0 else 0.0,
                }
            )

        # Redistribution highlights
        redist_df = (
            df[df["Redistributed_Quantity"] > 0]
            .sort_values("Redistributed_Quantity", ascending=False)
            .head(10)
        )
        redist_highlights = [
            {
                "district_key": r["District_Key"],
                "district_label": r["District_Label"],
                "state_label": r["State_Label"],
                "resource": r["Resource"],
                "redistributed": int(r["Redistributed_Quantity"]),
                "allocation_pct": float(r["Allocation_Percentage"]),
            }
            for _, r in redist_df.iterrows()
        ]

        # Sortable paginated gap table
        sort_col_map = {
            "unmet": "Unmet_Quantity",
            "required": "Required_Quantity",
            "allocated": "Allocated_Quantity",
            "pct": "Allocation_Percentage",
            "priority": "Priority_Score",
            "redistributed": "Redistributed_Quantity",
        }
        scol = sort_col_map.get(sort_by, "Unmet_Quantity")
        asc = sort_dir.lower() == "asc"
        sorted_df = df.sort_values([scol, "District_Label"], ascending=[asc, True])
        total_rows = len(sorted_df)
        start = max(page - 1, 0) * page_size
        slice_df = sorted_df.iloc[start : start + page_size]

        items = [
            {
                "district_key": r["District_Key"],
                "district": r["District"],
                "district_label": r["District_Label"],
                "state": r["State"],
                "state_label": r["State_Label"],
                "risk": r["Risk"],
                "event": r["Event"],
                "resource": r["Resource"],
                "people_at_risk": int(r["Estimated_People_At_Risk"]),
                "required": int(r["Required_Quantity"]),
                "local_available": int(r["Local_Available"]),
                "local_allocated": int(r["Local_Allocated"]),
                "redistributed": int(r["Redistributed_Quantity"]),
                "allocated": int(r["Allocated_Quantity"]),
                "unmet": int(r["Unmet_Quantity"]),
                "allocation_pct": round(float(r["Allocation_Percentage"]), 2),
                "priority_score": int(r["Priority_Score"]),
            }
            for _, r in slice_df.iterrows()
        ]

        return {
            "totals": {
                "required": int(round(total_req)),
                "local_allocated": int(round(total_local)),
                "redistributed": int(round(total_redist)),
                "allocated": int(round(total_alloc)),
                "unmet": int(round(total_unmet)),
                "coverage_pct": cov_pct,
            },
            "by_resource": by_resource,
            "by_state": by_state,
            "redistribution_highlights": redist_highlights,
            "total": int(total_rows),
            "page": page,
            "page_size": page_size,
            "items": items,
        }

    def export_allocations_csv(
        self,
        state: Optional[str] = None,
        resource: Optional[str] = None,
        risk: Optional[str] = None,
        event: Optional[str] = None,
    ) -> bytes:
        df = self.allocation
        if state:
            states = [s.strip() for s in state.split(",") if s.strip()]
            if states:
                df = df[df["State"].isin(states)]
        if resource:
            resources = [r.strip() for r in resource.split(",") if r.strip()]
            if resources:
                df = df[df["Resource"].isin(resources)]
        if risk:
            risks = [r.strip().upper() for r in risk.split(",") if r.strip()]
            if risks:
                df = df[df["Risk"].isin(risks)]
        if event:
            events = [e.strip() for e in event.split(",") if e.strip()]
            if events:
                df = df[df["Event"].isin(events)]
        cols = [
            "District",
            "State",
            "Risk",
            "Event",
            "Resource",
            "Estimated_People_At_Risk",
            "Required_Quantity",
            "Local_Available",
            "Local_Allocated",
            "Redistributed_Quantity",
            "Allocated_Quantity",
            "Unmet_Quantity",
            "Allocation_Percentage",
        ]
        return df.sort_values("Unmet_Quantity", ascending=False)[cols].to_csv(index=False).encode("utf-8")

    def _run_allocation_pass(
        self,
        base: pd.DataFrame,
        inv: pd.DataFrame,
        exposure_high: float,
        exposure_medium: float,
        inventory_multiplier: float,
        coverage_scale: float,
        redistribution_policy: str,
    ) -> pd.DataFrame:
        df = base.copy()
        exp_ratio = np.where(
            df["Risk"] == "HIGH",
            exposure_high / 0.40,
            np.where(df["Risk"] == "MEDIUM", exposure_medium / 0.15, 1.0),
        )
        df["Sim_Required"] = np.round(
            df["Required_Quantity"].to_numpy(dtype=float) * exp_ratio * coverage_scale
        )

        # Sort highest risk/priority rows first so local inventory goes to worst months first
        df = df.sort_values(
            ["Priority_Score", "Risk", "Sim_Required"],
            ascending=[False, True, False],
        ).reset_index(drop=True)

        inv_lookup = {
            (r["District"], r["State"], r["Resource"]): float(
                round(r["Available_Quantity"] * inventory_multiplier)
            )
            for _, r in inv.iterrows()
        }

        sim_local = np.zeros(len(df), dtype=float)
        rem_inv = inv_lookup.copy()
        records = df[["District", "State", "Resource", "Sim_Required"]].to_dict("records")
        for i, rec in enumerate(records):
            key = (rec["District"], rec["State"], rec["Resource"])
            avail = rem_inv.get(key, 0.0)
            used = min(rec["Sim_Required"], avail)
            sim_local[i] = used
            if key in rem_inv:
                rem_inv[key] = max(0.0, avail - used)

        df["Sim_Local"] = sim_local
        df["Sim_Remaining"] = df["Sim_Required"] - df["Sim_Local"]
        df["Sim_Redist"] = 0.0

        if redistribution_policy in {"same_state", "national"}:
            for resource in df["Resource"].unique():
                res_idx = df.index[df["Resource"] == resource]
                if redistribution_policy == "same_state":
                    for st, g in df.loc[res_idx].groupby("State"):
                        pool = sum(
                            qty
                            for (d, s, r), qty in rem_inv.items()
                            if r == resource and s == st and qty > 0
                        )
                        if pool <= 0:
                            continue
                        needy = g[g["Sim_Remaining"] > 0].sort_values(
                            "Priority_Score", ascending=False
                        )
                        for idx, row in needy.iterrows():
                            if pool <= 0:
                                break
                            take = min(float(row["Sim_Remaining"]), pool)
                            df.at[idx, "Sim_Redist"] = take
                            pool -= take
                else:
                    pool = sum(
                        qty
                        for (d, s, r), qty in rem_inv.items()
                        if r == resource and qty > 0
                    )
                    if pool <= 0:
                        continue
                    needy = df.loc[res_idx]
                    needy = needy[needy["Sim_Remaining"] > 0].sort_values(
                        "Priority_Score", ascending=False
                    )
                    for idx, row in needy.iterrows():
                        if pool <= 0:
                            break
                        take = min(float(row["Sim_Remaining"]), pool)
                        df.at[idx, "Sim_Redist"] = take
                        pool -= take

        df["Sim_Allocated"] = df["Sim_Local"] + df["Sim_Redist"]
        df["Sim_Unmet"] = df["Sim_Required"] - df["Sim_Allocated"]
        return df

    def simulate_allocation(
        self,
        exposure_high: float = 0.40,
        exposure_medium: float = 0.15,
        inventory_multiplier: float = 1.0,
        coverage_scale: float = 1.0,
        redistribution_policy: str = "same_state",
        state_filter: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Run a live apples-to-apples what-if simulation with strict single-use inventory."""
        base = self.allocation.copy()
        inv = self.inventory.copy()
        if state_filter:
            states = [s.strip() for s in state_filter.split(",") if s.strip()]
            if states:
                base = base[base["State"].isin(states)]
                inv = inv[inv["State"].isin(states)]

        if base.empty:
            return {"error": "No allocation rows match the selected state filter."}

        base_run = self._run_allocation_pass(
            base, inv, 0.40, 0.15, 1.0, 1.0, "same_state"
        )
        sim_run = self._run_allocation_pass(
            base,
            inv,
            exposure_high,
            exposure_medium,
            inventory_multiplier,
            coverage_scale,
            redistribution_policy,
        )

        base_req = float(base_run["Sim_Required"].sum())
        base_local = float(base_run["Sim_Local"].sum())
        base_redist = float(base_run["Sim_Redist"].sum())
        base_alloc = float(base_run["Sim_Allocated"].sum())
        base_pct = round(base_alloc / base_req * 100, 2) if base_req > 0 else 0.0

        sim_req_tot = float(sim_run["Sim_Required"].sum())
        sim_local_tot = float(sim_run["Sim_Local"].sum())
        sim_redist_tot = float(sim_run["Sim_Redist"].sum())
        sim_alloc_tot = float(sim_run["Sim_Allocated"].sum())
        sim_unmet_tot = float(sim_run["Sim_Unmet"].sum())
        sim_pct = round(sim_alloc_tot / sim_req_tot * 100, 2) if sim_req_tot > 0 else 0.0

        base_covered_rows = int((base_run["Sim_Allocated"] >= base_run["Sim_Required"]).sum())
        sim_covered_rows = int((sim_run["Sim_Allocated"] >= sim_run["Sim_Required"]).sum())

        base_res = (
            base_run.groupby("Resource", as_index=False)
            .agg(base_req=("Sim_Required", "sum"), base_alloc=("Sim_Allocated", "sum"))
        )
        sim_res = (
            sim_run.groupby("Resource", as_index=False)
            .agg(
                sim_req=("Sim_Required", "sum"),
                sim_local=("Sim_Local", "sum"),
                sim_redist=("Sim_Redist", "sum"),
                sim_alloc=("Sim_Allocated", "sum"),
                sim_unmet=("Sim_Unmet", "sum"),
            )
        )
        by_res = base_res.merge(sim_res, on="Resource").sort_values("sim_req", ascending=False)
        resource_comparison = []
        for _, r in by_res.iterrows():
            bp = round(float(r["base_alloc"]) / float(r["base_req"]) * 100, 2) if r["base_req"] > 0 else 0.0
            sp = round(float(r["sim_alloc"]) / float(r["sim_req"]) * 100, 2) if r["sim_req"] > 0 else 0.0
            resource_comparison.append(
                {
                    "resource": r["Resource"],
                    "baseline_pct": bp,
                    "simulated_pct": sp,
                    "delta_pct": round(sp - bp, 2),
                    "baseline_allocated": int(round(r["base_alloc"])),
                    "simulated_allocated": int(round(r["sim_alloc"])),
                    "simulated_redistributed": int(round(r["sim_redist"])),
                    "simulated_required": int(round(r["sim_req"])),
                    "simulated_unmet": int(round(r["sim_unmet"])),
                }
            )

        base_st = (
            base_run.groupby(["State", "State_Label"], as_index=False)
            .agg(base_req=("Sim_Required", "sum"), base_alloc=("Sim_Allocated", "sum"))
        )
        sim_st = (
            sim_run.groupby(["State", "State_Label"], as_index=False)
            .agg(
                sim_req=("Sim_Required", "sum"),
                sim_alloc=("Sim_Allocated", "sum"),
                sim_redist=("Sim_Redist", "sum"),
            )
        )
        by_st = base_st.merge(sim_st, on=["State", "State_Label"])
        by_st["bp"] = np.where(by_st["base_req"] > 0, by_st["base_alloc"] / by_st["base_req"] * 100, 0.0)
        by_st["sp"] = np.where(by_st["sim_req"] > 0, by_st["sim_alloc"] / by_st["sim_req"] * 100, 0.0)
        by_st["gain"] = by_st["sp"] - by_st["bp"]
        top_gainers = [
            {
                "state": r["State"],
                "state_label": r["State_Label"],
                "baseline_pct": round(float(r["bp"]), 2),
                "simulated_pct": round(float(r["sp"]), 2),
                "gain_pct": round(float(r["gain"]), 2),
                "extra_units": int(round(r["sim_alloc"] - r["base_alloc"])),
                "redistributed": int(round(r["sim_redist"])),
            }
            for _, r in by_st.sort_values("gain", ascending=False).head(8).iterrows()
        ]

        return {
            "params": {
                "exposure_high": exposure_high,
                "exposure_medium": exposure_medium,
                "inventory_multiplier": inventory_multiplier,
                "coverage_scale": coverage_scale,
                "redistribution_policy": redistribution_policy,
                "state": state_filter,
            },
            "inventory_note": "Uses strict single-use inventory conservation (prevents double-counting across HIGH/MEDIUM rows).",
            "baseline": {
                "required": int(round(base_req)),
                "local_allocated": int(round(base_local)),
                "redistributed": int(round(base_redist)),
                "allocated": int(round(base_alloc)),
                "unmet": int(round(base_req - base_alloc)),
                "coverage_pct": base_pct,
                "fully_met_rows": base_covered_rows,
            },
            "simulated": {
                "required": int(round(sim_req_tot)),
                "local_allocated": int(round(sim_local_tot)),
                "redistributed": int(round(sim_redist_tot)),
                "allocated": int(round(sim_alloc_tot)),
                "unmet": int(round(sim_unmet_tot)),
                "coverage_pct": sim_pct,
                "fully_met_rows": sim_covered_rows,
            },
            "deltas": {
                "coverage_pct_gain": round(sim_pct - base_pct, 2),
                "extra_units_allocated": int(round(sim_alloc_tot - base_alloc)),
                "extra_redistributed": int(round(sim_redist_tot - base_redist)),
                "extra_fully_met_rows": sim_covered_rows - base_covered_rows,
            },
            "by_resource": resource_comparison,
            "top_gaining_states": top_gainers,
        }

    def list_districts(self, search: Optional[str] = None, state: Optional[str] = None) -> List[Dict[str, Any]]:
        df = self.priority
        if state:
            df = df[df["State"] == state]
        if search:
            q = search.strip().lower()
            df = df[
                df["District_Label"].str.lower().str.contains(q, na=False)
                | df["State_Label"].str.lower().str.contains(q, na=False)
            ]
        return [
            {
                "district_key": r["District_Key"],
                "district": r["District"],
                "district_label": r["District_Label"],
                "state": r["State"],
                "state_label": r["State_Label"],
                "rank": int(r["Rank"]),
                "priority_score": int(r["Priority_Score"]),
                "priority_index": round(float(r["Priority_Index"]), 1),
                "high_risk_events": int(r["High_Risk_Events"]),
                "medium_risk_events": int(r["Medium_Risk_Events"]),
                "population_matched": bool(r["Population_Matched"]),
            }
            for _, r in df.iterrows()
        ]

    def get_visualization_districts(self) -> List[Dict[str, Any]]:
        """Return district records in the shape used by the interactive frontend."""
        original = self.allocation.groupby(["District_Key", "Resource"], as_index=False).agg(
            required=("Required_Quantity", "sum"),
            local=("Local_Allocated", "sum"),
            redistributed=("Redistributed_Quantity", "sum"),
            allocated=("Allocated_Quantity", "sum"),
            unmet=("Unmet_Quantity", "sum"),
        )
        checked_rows = self._run_allocation_pass(
            self.allocation,
            self.inventory,
            0.40,
            0.15,
            1.0,
            1.0,
            "local_only",
        )
        checked = checked_rows.groupby(["District_Key", "Resource"], as_index=False).agg(
            required=("Sim_Required", "sum"),
            local=("Sim_Local", "sum"),
            allocated=("Sim_Allocated", "sum"),
            unmet=("Sim_Unmet", "sum"),
        )
        inventory = self.inventory.groupby(["District", "State", "Resource"], as_index=False)[
            "Available_Quantity"
        ].sum()
        inventory["District_Key"] = inventory.apply(
            lambda r: make_key(r["State"], r["District"]), axis=1
        )
        inventory_by_key = inventory.groupby(["District_Key", "Resource"])["Available_Quantity"].sum()
        original_by_key = original.set_index(["District_Key", "Resource"])
        checked_by_key = checked.set_index(["District_Key", "Resource"])
        people_by_key = {
            key: group.sort_values("Month")
            for key, group in self.people.groupby("District_Key")
        }

        def allocation_record(
            rows: pd.DataFrame,
            key: str,
            resource: str,
            checked_run: bool,
        ) -> Dict[str, Any]:
            if (key, resource) in rows.index:
                row = rows.loc[(key, resource)]
                if isinstance(row, pd.DataFrame):
                    row = row.iloc[0]
            else:
                row = None

            if checked_run:
                required = float(row["required"]) if row is not None else 0.0
                local = float(row["local"]) if row is not None else 0.0
                redistributed = 0.0
                allocated = float(row["allocated"]) if row is not None else 0.0
                unmet = float(row["unmet"]) if row is not None else 0.0
            else:
                required = float(row["required"]) if row is not None else 0.0
                local = float(row["local"]) if row is not None else 0.0
                redistributed = float(row["redistributed"]) if row is not None else 0.0
                allocated = float(row["allocated"]) if row is not None else 0.0
                unmet = float(row["unmet"]) if row is not None else 0.0

            available = float(inventory_by_key.get((key, resource), 0.0))
            return {
                "required": int(round(required)),
                "availableLocal": int(round(available)),
                "allocatedLocal": int(round(local)),
                "redistributed": int(round(redistributed)),
                "allocatedTotal": int(round(allocated)),
                "unmet": int(round(unmet)),
                "coveragePct": round(allocated / required * 100, 2) if required > 0 else 0.0,
            }

        def totals(allocations: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
            keys = ("required", "availableInventory", "allocatedLocal", "redistributed", "allocated", "unmet")
            summed = {name: 0 for name in keys}
            for row in allocations.values():
                summed["required"] += row["required"]
                summed["availableInventory"] += row["availableLocal"]
                summed["allocatedLocal"] += row["allocatedLocal"]
                summed["redistributed"] += row["redistributed"]
                summed["allocated"] += row["allocatedTotal"]
                summed["unmet"] += row["unmet"]
            summed["coveragePct"] = (
                round(summed["allocated"] / summed["required"] * 100, 2)
                if summed["required"] > 0
                else 0.0
            )
            return summed

        records: List[Dict[str, Any]] = []
        for _, priority_row in self.priority.iterrows():
            key = priority_row["District_Key"]
            district_people = people_by_key.get(key, self.people.iloc[0:0])
            if district_people.empty:
                continue

            non_normal = district_people[district_people["Event"] != "Normal"]
            event_scores = non_normal.groupby("Event")["Priority"].sum()
            event = str(event_scores.idxmax()) if not event_scores.empty else "Normal"
            event_rows = (
                district_people[district_people["Event"] == event]
                if event != "Normal"
                else district_people
            )
            peak_row = event_rows.sort_values(
                ["Priority", "Estimated_People_At_Risk"],
                ascending=[False, False],
            ).iloc[0]

            risk = str(peak_row["Risk"])
            severity = {"HIGH": "High", "MEDIUM": "Elevated", "LOW": "Moderate"}.get(
                risk, "Baseline"
            )
            if event == "Normal":
                severity = "Baseline"

            event_z = (
                float(peak_row["Temperature_Z_Score"])
                if event in {"Cold", "Heat"}
                else float(peak_row["Rainfall_Z_Score"])
            )
            month_name = MONTH_FULL_NAMES[int(peak_row["Month"])]
            if event == "Cold":
                metric_label = f"Cold anomaly ({month_name})"
                metric_value = (
                    f"{float(peak_row['Mean_Temperature']):.1f}°C"
                    if pd.notna(peak_row.get("Mean_Temperature"))
                    else "Not available"
                )
                baseline_value = (
                    f"{float(peak_row['Hist_Mean_Temp']):.1f}°C baseline"
                    if pd.notna(peak_row.get("Hist_Mean_Temp"))
                    else "Historical baseline unavailable"
                )
            elif event == "Heat":
                metric_label = f"Heat anomaly ({month_name})"
                metric_value = (
                    f"{float(peak_row['Mean_Temperature']):.1f}°C"
                    if pd.notna(peak_row.get("Mean_Temperature"))
                    else "Not available"
                )
                baseline_value = (
                    f"{float(peak_row['Hist_Mean_Temp']):.1f}°C baseline"
                    if pd.notna(peak_row.get("Hist_Mean_Temp"))
                    else "Historical baseline unavailable"
                )
            elif event == "Heavy Rainfall":
                metric_label = f"Rainfall anomaly ({month_name})"
                metric_value = (
                    f"{float(peak_row['Rainfall']):.1f} mm"
                    if pd.notna(peak_row.get("Rainfall"))
                    else "Not available"
                )
                baseline_value = (
                    f"{float(peak_row['Hist_Mean_Rain']):.1f} mm baseline"
                    if pd.notna(peak_row.get("Hist_Mean_Rain"))
                    else "Historical baseline unavailable"
                )
            else:
                metric_label = "Peak departure"
                metric_value = f"{event_z:+.2f}σ"
                baseline_value = "1981–2023 historical baseline"

            population_value = district_people["District Population"].dropna()
            population = float(population_value.iloc[0]) if not population_value.empty else 0.0
            exposure = int(district_people["Estimated_People_At_Risk"].max())
            original_allocations: Dict[str, Dict[str, Any]] = {}
            checked_allocations: Dict[str, Dict[str, Any]] = {}
            for resource_name, resource_id in RESOURCE_IDS.items():
                original_allocations[resource_id] = allocation_record(
                    original_by_key, key, resource_name, False
                )
                checked_allocations[resource_id] = allocation_record(
                    checked_by_key, key, resource_name, True
                )

            monthly_weather = [
                {
                    "month": MONTH_NAMES[int(r["Month"])],
                    "monthIndex": int(r["Month"]) - 1,
                    "temp2024": float(r["Mean_Temperature"])
                    if pd.notna(r.get("Mean_Temperature"))
                    else 0.0,
                    "tempBaseline": float(r["Hist_Mean_Temp"])
                    if pd.notna(r.get("Hist_Mean_Temp"))
                    else 0.0,
                    "rain2024": float(r["Rainfall"]) if pd.notna(r.get("Rainfall")) else 0.0,
                    "rainBaseline": float(r["Hist_Mean_Rain"])
                    if pd.notna(r.get("Hist_Mean_Rain"))
                    else 0.0,
                    "anomalyZ": round(
                        float(r["Temperature_Z_Score"])
                        if event in {"Cold", "Heat"}
                        else float(r["Rainfall_Z_Score"]),
                        2,
                    ),
                }
                for _, r in district_people.iterrows()
            ]

            records.append(
                {
                    "districtKey": key,
                    "district": priority_row["District"],
                    "districtLabel": priority_row["District_Label"],
                    "state": priority_row["State"],
                    "stateLabel": priority_row["State_Label"],
                    "population": int(round(population)),
                    "populationMatched": bool(priority_row["Population_Matched"]),
                    "populationSource": (
                        "Matched Census Table"
                        if bool(priority_row["Population_Matched"])
                        else "Unmatched Census Data"
                    ),
                    "eventType": event,
                    "riskSeverity": severity,
                    "priorityScore": int(round(float(priority_row["Priority_Index"]))),
                    "anomalyZScore": round(event_z, 2),
                    "peakMetricLabel": metric_label,
                    "peakMetricValue": metric_value,
                    "baselineMetricValue": baseline_value,
                    "estimatedExposure": exposure,
                    "exposureSharePct": round(exposure / population * 100, 1)
                    if population > 0
                    else 0.0,
                    "whyPrioritised": str(peak_row["Reason"]),
                    "monthlyWeather": monthly_weather,
                    "originalAllocations": original_allocations,
                    "inventoryCheckedAllocations": checked_allocations,
                    "originalTotals": totals(original_allocations),
                    "inventoryCheckedTotals": totals(checked_allocations),
                }
            )
        return records

    def get_district_detail(self, state: str, district: str) -> Optional[Dict[str, Any]]:
        dk = make_key(state, district)
        prio_row = self.priority[self.priority["District_Key"] == dk]
        if prio_row.empty:
            return None
        pr = prio_row.iloc[0]

        p_rows = self.people[self.people["District_Key"] == dk].sort_values("Month")
        calendar = []
        for _, r in p_rows.iterrows():
            calendar.append(
                {
                    "month": int(r["Month"]),
                    "label": MONTH_NAMES[int(r["Month"])],
                    "full_label": MONTH_FULL_NAMES[int(r["Month"])],
                    "risk": r["Risk"],
                    "event": r["Event"],
                    "priority": int(r["Priority"]),
                    "resources": r["Resources_List"],
                    "est_people_at_risk": int(r["Estimated_People_At_Risk"]),
                    "mean_temp": round(float(r["Mean_Temperature"]), 2) if pd.notna(r.get("Mean_Temperature")) else None,
                    "hist_temp": round(float(r["Hist_Mean_Temp"]), 2) if pd.notna(r.get("Hist_Mean_Temp")) else None,
                    "temp_std": round(float(r["Hist_Std_Temp"]), 2) if pd.notna(r.get("Hist_Std_Temp")) else None,
                    "temp_z": round(float(r["Temperature_Z_Score"]), 2),
                    "rainfall": round(float(r["Rainfall"]), 2) if pd.notna(r.get("Rainfall")) else None,
                    "hist_rain": round(float(r["Hist_Mean_Rain"]), 2) if pd.notna(r.get("Hist_Mean_Rain")) else None,
                    "rain_std": round(float(r["Hist_Std_Rain"]), 2) if pd.notna(r.get("Hist_Std_Rain")) else None,
                    "rain_z": round(float(r["Rainfall_Z_Score"]), 2),
                    "reason": r["Reason"],
                }
            )

        # 44-year annual climate series (1981-2024)
        w_df = self.weather[(self.weather["District"] == district) & (self.weather["State"] == state)]
        annual_history = []
        if not w_df.empty:
            ann = (
                w_df.groupby("Year", as_index=False)
                .agg(
                    mean_temp=("Mean_Temperature", "mean"),
                    rainfall=("Rainfall", "sum"),
                )
                .sort_values("Year")
            )
            hist_only = ann[ann["Year"] <= 2023]
            t_base = float(hist_only["mean_temp"].mean())
            t_std = float(hist_only["mean_temp"].std()) or 0.01
            r_base = float(hist_only["rainfall"].mean())
            r_std = float(hist_only["rainfall"].std()) or 0.01

            for _, yr in ann.iterrows():
                annual_history.append(
                    {
                        "year": int(yr["Year"]),
                        "mean_temp": round(float(yr["mean_temp"]), 2),
                        "temp_baseline": round(t_base, 2),
                        "temp_plus_1s": round(t_base + t_std, 2),
                        "temp_minus_1s": round(t_base - t_std, 2),
                        "temp_plus_2s": round(t_base + 2 * t_std, 2),
                        "temp_minus_2s": round(t_base - 2 * t_std, 2),
                        "temp_anomaly": round(float(yr["mean_temp"]) - t_base, 2),
                        "rainfall": round(float(yr["rainfall"]), 1),
                        "rain_baseline": round(r_base, 1),
                        "rain_plus_1s": round(r_base + r_std, 1),
                        "rain_plus_2s": round(r_base + 2 * r_std, 1),
                    }
                )
        else:
            t_base, t_std, r_base, r_std = 0.0, 0.0, 0.0, 0.0

        # District allocation rows
        alloc_rows = self.allocation[self.allocation["District_Key"] == dk].sort_values(
            "Unmet_Quantity", ascending=False
        )
        allocations = [
            {
                "resource": r["Resource"],
                "risk": r["Risk"],
                "event": r["Event"],
                "required": int(r["Required_Quantity"]),
                "local_available": int(r["Local_Available"]),
                "local_allocated": int(r["Local_Allocated"]),
                "redistributed": int(r["Redistributed_Quantity"]),
                "allocated": int(r["Allocated_Quantity"]),
                "unmet": int(r["Unmet_Quantity"]),
                "allocation_pct": round(float(r["Allocation_Percentage"]), 2),
            }
            for _, r in alloc_rows.iterrows()
        ]

        return {
            "district_key": dk,
            "district": pr["District"],
            "district_label": pr["District_Label"],
            "state": pr["State"],
            "state_label": pr["State_Label"],
            "rank": int(pr["Rank"]),
            "total_districts": self.total_districts,
            "priority_score": int(pr["Priority_Score"]),
            "priority_index": round(float(pr["Priority_Index"]), 1),
            "high_risk_events": int(pr["High_Risk_Events"]),
            "medium_risk_events": int(pr["Medium_Risk_Events"]),
            "population_matched": bool(pr["Population_Matched"]),
            "population": int(pr["District_Population"]) if pd.notna(pr["District_Population"]) else None,
            "peak_people_at_risk": int(pr["Peak_People_At_Risk"]) if pd.notna(pr["Peak_People_At_Risk"]) else 0,
            "person_months_at_risk": int(pr["Person_Months_At_Risk"]) if pd.notna(pr["Person_Months_At_Risk"]) else 0,
            "climate_baseline": {
                "temp_mean": round(t_base, 2),
                "temp_std": round(t_std, 2),
                "rain_annual_mean": round(r_base, 1),
                "rain_annual_std": round(r_std, 1),
            },
            "calendar": calendar,
            "annual_history": annual_history,
            "allocations": allocations,
        }

    def get_methodology(self) -> Dict[str, Any]:
        return {
            "pipeline": [
                {
                    "step": 1,
                    "title": "Historical Climate Baseline",
                    "detail": "Aggregates 43 years (1981–2023) of district-level monthly temperature and rainfall to compute mean (μ) and standard deviation (σ).",
                },
                {
                    "step": 2,
                    "title": "Z-Score Anomaly Risk Model",
                    "detail": "Evaluates 2024 months against their historical baseline: |Temp Z| ≥ 2σ or Rain Z ≥ +2σ → HIGH (Priority 3); ≥ 1σ → MEDIUM (Priority 2); otherwise LOW (0).",
                },
                {
                    "step": 3,
                    "title": "Population Exposure Estimation",
                    "detail": "Applies exposure factors to matched district populations: HIGH = 40%, MEDIUM = 15%, LOW = 0%. Tracks Peak Unique People separately from Person-Months.",
                },
                {
                    "step": 4,
                    "title": "Resource Requirement Mapping",
                    "detail": "Maps weather events to 3 relief essentials each (Cold: Blankets, Warm Clothing, Heating; Heat: Drinking Water, Cooling, ORS; Rain: Emergency Supplies, Shelter, Rain Protection).",
                },
                {
                    "step": 5,
                    "title": "Allocation & Surplus Pooling",
                    "detail": "Fulfils local district demand first from available inventory, then redistributes remaining same-state surplus to priority-ranked districts.",
                },
            ],
            "thresholds": {
                "high_z": 2.0,
                "medium_z": 1.0,
                "exposure_high": 0.40,
                "exposure_medium": 0.15,
                "priority_high": 3,
                "priority_medium": 2,
            },
            "coverage_factors": COVERAGE_FACTORS,
            "data_quality": {
                "total_district_state_pairs": self.total_districts,
                "matched_district_state_pairs": self.matched_districts,
                "unmatched_district_state_pairs": self.unmatched_districts,
                "weather_rows": int(len(self.weather)),
                "years_covered": "1981–2024 (44 years)",
                "states_covered": int(self.priority["State"].nunique()),
            },
        }


data_service = DataService()
