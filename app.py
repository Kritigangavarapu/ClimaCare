import streamlit as st
import pandas as pd
from pathlib import Path

# -----------------------------
# PAGE CONFIG
# -----------------------------

st.set_page_config(
    page_title="WinterAid",
    page_icon="🌍",
    layout="wide"
)

# -----------------------------
# PATHS
# -----------------------------

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

ASSESSMENTS = DATA_DIR / "WinterAid_2024_assessments.csv"
PRIORITY = DATA_DIR / "WinterAid_district_priority.csv"
PEOPLE = DATA_DIR / "WinterAid_people_at_risk.csv"
INVENTORY = DATA_DIR / "resources.csv"
ALLOCATION = DATA_DIR / "WinterAid_allocation.csv"


# -----------------------------
# LOAD DATA
# -----------------------------

@st.cache_data
def load_data():

    assessments = pd.read_csv(ASSESSMENTS)
    priority = pd.read_csv(PRIORITY)
    people = pd.read_csv(PEOPLE)
    inventory = pd.read_csv(INVENTORY)
    allocation = pd.read_csv(ALLOCATION)

    return assessments, priority, people, inventory, allocation


assessments, priority, people, inventory, allocation = load_data()


# -----------------------------
# HEADER
# -----------------------------

st.title("🌍 WinterAid")
st.caption(
    "Weather-driven emergency resource allocation"
)

st.divider()


# -----------------------------
# SIDEBAR
# -----------------------------

st.sidebar.title("Navigation")

page = st.sidebar.radio(
    "Go to",
    [
        "Dashboard",
        "District Risk",
        "Resource Allocation",
        "District Explorer"
    ]
)


# =========================================================
# DASHBOARD
# =========================================================

if page == "Dashboard":

    st.header("Emergency Response Dashboard")

    # Metrics

    total_districts = priority["District"].nunique()

    high_risk = (
        assessments["Risk"] == "HIGH"
    ).sum()

    medium_risk = (
        assessments["Risk"] == "MEDIUM"
    ).sum()

    people_at_risk = (
        people["Estimated_People_At_Risk"]
        .sum()
    )

    total_required = allocation[
        "Required_Quantity"
    ].sum()

    total_allocated = allocation[
        "Allocated_Quantity"
    ].sum()

    allocation_percentage = (
        total_allocated / total_required * 100
        if total_required > 0
        else 0
    )

    # Metrics row

    col1, col2, col3, col4 = st.columns(4)

    col1.metric(
        "Districts",
        f"{total_districts:,}"
    )

    col2.metric(
        "High-Risk Events",
        f"{high_risk:,}"
    )

    col3.metric(
        "People at Risk",
        f"{people_at_risk:,}"
    )

    col4.metric(
        "Allocation",
        f"{allocation_percentage:.2f}%"
    )

    st.divider()

    # Risk distribution

    st.subheader("Risk Distribution")

    risk_counts = (
        assessments["Risk"]
        .value_counts()
        .reindex(
            ["HIGH", "MEDIUM", "LOW"],
            fill_value=0
        )
    )

    st.bar_chart(risk_counts)

    # Events

    st.subheader("Weather Events")

    event_counts = (
        assessments["Event"]
        .value_counts()
    )

    st.bar_chart(event_counts)

    # Top districts

    st.subheader("Highest Priority Districts")

    top_priority = priority[
        [
            "District",
            "State",
            "High_Risk_Events",
            "Medium_Risk_Events",
            "Priority_Score",
            "Priority_Index"
        ]
    ].head(10)

    st.dataframe(
        top_priority,
        use_container_width=True,
        hide_index=True
    )


# =========================================================
# DISTRICT RISK
# =========================================================

elif page == "District Risk":

    st.header("District Risk Assessment")

    display = assessments[
        [
            "District",
            "State",
            "Month",
            "Risk",
            "Event",
            "Priority"
        ]
    ].copy()

    risk_filter = st.multiselect(
        "Risk level",
        ["HIGH", "MEDIUM", "LOW"],
        default=["HIGH", "MEDIUM"]
    )

    if risk_filter:
        display = display[
            display["Risk"].isin(risk_filter)
        ]

    st.dataframe(
        display,
        use_container_width=True,
        hide_index=True
    )


# =========================================================
# RESOURCE ALLOCATION
# =========================================================

elif page == "Resource Allocation":

    st.header("Resource Allocation")

    allocation_display = allocation.copy()

    allocation_display["Unmet_Quantity"] = (
        allocation_display["Required_Quantity"]
        - allocation_display["Allocated_Quantity"]
    )

    allocation_display["Allocation_Percentage"] = (
        allocation_display["Allocated_Quantity"]
        / allocation_display["Required_Quantity"]
        .replace(0, 1)
        * 100
    )

    st.dataframe(
        allocation_display,
        use_container_width=True,
        hide_index=True
    )

    st.divider()

    total_required = allocation[
        "Required_Quantity"
    ].sum()

    total_allocated = allocation[
        "Allocated_Quantity"
    ].sum()

    total_unmet = (
        total_required -
        total_allocated
    )

    col1, col2, col3 = st.columns(3)

    col1.metric(
        "Total Required",
        f"{total_required:,.0f}"
    )

    col2.metric(
        "Total Allocated",
        f"{total_allocated:,.0f}"
    )

    col3.metric(
        "Total Unmet",
        f"{total_unmet:,.0f}"
    )


# =========================================================
# DISTRICT EXPLORER
# =========================================================

elif page == "District Explorer":

    st.header("District Explorer")

    districts = sorted(
        priority["District"].dropna().unique()
    )

    selected_district = st.selectbox(
        "Select a district",
        districts
    )

    district_assessments = assessments[
        assessments["District"] ==
        selected_district
    ]

    district_priority = priority[
        priority["District"] ==
        selected_district
    ]

    district_people = people[
        people["District"] ==
        selected_district
    ]

    district_allocation = allocation[
        allocation["District"] ==
        selected_district
    ]

    if not district_priority.empty:

        row = district_priority.iloc[0]

        col1, col2, col3 = st.columns(3)

        col1.metric(
            "Priority Score",
            f"{row['Priority_Score']:.0f}"
        )

        col2.metric(
            "Priority Index",
            f"{row['Priority_Index']:.1f}%"
        )

        if not district_people.empty:
            people_value = (
                district_people[
                    "Estimated_People_At_Risk"
                ].max()
            )
        else:
            people_value = 0

        col3.metric(
            "Estimated People at Risk",
            f"{people_value:,.0f}"
        )

    st.subheader("Weather Risk")

    st.dataframe(
        district_assessments[
            [
                "Month",
                "Risk",
                "Event",
                "Priority"
            ]
        ],
        use_container_width=True,
        hide_index=True
    )

    st.subheader("Resource Allocation")

    if not district_allocation.empty:

        district_allocation = district_allocation.copy()

        district_allocation[
            "Unmet_Quantity"
        ] = (
            district_allocation[
                "Required_Quantity"
            ]
            -
            district_allocation[
                "Allocated_Quantity"
            ]
        )

        st.dataframe(
            district_allocation,
            use_container_width=True,
            hide_index=True
        )

    else:

        st.info(
            "No resource allocation data available "
            "for this district."
        )