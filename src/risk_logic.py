import pandas as pd

DATA_PATH = "data/WinterAid_weather_prepared.csv"

weather_data = pd.read_csv(DATA_PATH)

print("Dataset loaded successfully!")
print("Rows:", len(weather_data))
print("Columns:", weather_data.columns.tolist())


def calculate_risk(row):
    temperature_z = row["Temperature_Z_Score"]
    rainfall_z = row["Rainfall_Z_Score"]

    if temperature_z <= -2:
        return "HIGH", "Cold"

    if temperature_z >= 2:
        return "HIGH", "Heat"

    if rainfall_z >= 2:
        return "HIGH", "Heavy Rainfall"

    if temperature_z <= -1:
        return "MEDIUM", "Cold"

    if temperature_z >= 1:
        return "MEDIUM", "Heat"

    if rainfall_z >= 1:
        return "MEDIUM", "Heavy Rainfall"

    return "LOW", "Normal"


def recommend_resources(weather_event):
    if weather_event == "Cold":
        return [
            "Blankets",
            "Warm Clothing",
            "Heating Support"
        ]

    if weather_event == "Heat":
        return [
            "Drinking Water",
            "Cooling Support",
            "ORS"
        ]

    if weather_event == "Heavy Rainfall":
        return [
            "Emergency Supplies",
            "Shelter Support",
            "Rain Protection"
        ]

    return []


def calculate_priority(risk_level):
    if risk_level == "HIGH":
        return 3

    if risk_level == "MEDIUM":
        return 2

    return 0


def assess_district(row):
    risk_level, weather_event = calculate_risk(row)

    resources = recommend_resources(weather_event)

    priority = calculate_priority(risk_level)

    return {
        "District": row["District"],
        "State": row["STATE"],
        "Year": row["Year"],
        "Month": row["Month"],
        "Risk": risk_level,
        "Event": weather_event,
        "Priority": priority,
        "Resources": resources
    }


def assess_all_weather_data(weather_data):
    results = weather_data.apply(
        assess_district,
        axis=1,
        result_type="expand"
    )

    results.columns = [
        "District",
        "State",
        "Year",
        "Month",
        "Risk",
        "Event",
        "Priority",
        "Resources"
    ]

    return results


def build_historical_baseline(historical_data):
    temperature_baseline = (
        historical_data
        .groupby(["ID", "Month"])["Mean_Temperature"]
        .mean()
    )

    rainfall_baseline = (
        historical_data
        .groupby(["ID", "Month"])["Rainfall"]
        .mean()
    )

    temperature_std = (
        historical_data
        .groupby(["ID", "Month"])["Mean_Temperature"]
        .std()
    )

    rainfall_std = (
        historical_data
        .groupby(["ID", "Month"])["Rainfall"]
        .std()
    )

    return (
        temperature_baseline,
        rainfall_baseline,
        temperature_std,
        rainfall_std
    )


def calculate_evaluation_anomalies(
    evaluation_data,
    temperature_baseline,
    rainfall_baseline,
    temperature_std,
    rainfall_std
):
    evaluation_data = evaluation_data.copy()

    evaluation_keys = pd.MultiIndex.from_frame(
        evaluation_data[["ID", "Month"]]
    )

    # Historical averages
    evaluation_data["Historical_Avg_Temperature"] = (
        evaluation_keys.map(temperature_baseline)
    )

    evaluation_data["Historical_Avg_Rainfall"] = (
        evaluation_keys.map(rainfall_baseline)
    )

    # Raw anomalies
    evaluation_data["Temperature_Anomaly"] = (
        evaluation_data["Mean_Temperature"]
        - evaluation_data["Historical_Avg_Temperature"]
    )

    evaluation_data["Rainfall_Anomaly"] = (
        evaluation_data["Rainfall"]
        - evaluation_data["Historical_Avg_Rainfall"]
    )

    # Historical variation
    evaluation_data["Temperature_Std"] = (
        evaluation_keys.map(temperature_std)
    )

    evaluation_data["Rainfall_Std"] = (
        evaluation_keys.map(rainfall_std)
    )

    # Standardized anomalies
    evaluation_data["Temperature_Z_Score"] = (
        evaluation_data["Temperature_Anomaly"]
        / evaluation_data["Temperature_Std"]
    )

    evaluation_data["Rainfall_Z_Score"] = (
        evaluation_data["Rainfall_Anomaly"]
        / evaluation_data["Rainfall_Std"]
    )

    return evaluation_data


def rank_districts(assessments):
    priority_data = assessments[
        assessments["Risk"] != "LOW"
    ].copy()

    priority_data = priority_data.sort_values(
        ["Priority", "Risk", "Event"],
        ascending=[False, True, True]
    )

    return priority_data

def create_district_priority(assessments):
    district_priority = (
        assessments
        .groupby(["District", "State"])
        .agg(
            High_Risk_Events=("Risk", lambda x: (x == "HIGH").sum()),
            Medium_Risk_Events=("Risk", lambda x: (x == "MEDIUM").sum()),
            Priority_Score=("Priority", "sum")
        )
        .reset_index()
    )

    max_score = district_priority["Priority_Score"].max()

    district_priority["Priority_Index"] = (
        district_priority["Priority_Score"] / max_score * 100
    )

    district_priority = district_priority.sort_values(
        "Priority_Score",
        ascending=False
    )

    return district_priority


# --------------------------------------------------
# Split historical and evaluation periods
# --------------------------------------------------

historical_data = weather_data[
    weather_data["Year"] <= 2023
].copy()

evaluation_data = weather_data[
    weather_data["Year"] == 2024
].copy()

print("\nHistorical data:")
print("Rows:", len(historical_data))
print(
    "Years:",
    historical_data["Year"].min(),
    "to",
    historical_data["Year"].max()
)

print("\nEvaluation data:")
print("Rows:", len(evaluation_data))
print(
    "Years:",
    evaluation_data["Year"].min(),
    "to",
    evaluation_data["Year"].max()
)


# --------------------------------------------------
# Learn historical patterns
# --------------------------------------------------

(
    temperature_baseline,
    rainfall_baseline,
    temperature_std,
    rainfall_std
) = build_historical_baseline(historical_data)

print("\nHistorical baselines created!")

print(
    "Temperature baseline records:",
    len(temperature_baseline)
)

print(
    "Rainfall baseline records:",
    len(rainfall_baseline)
)

print(
    "Temperature std records:",
    len(temperature_std)
)

print(
    "Rainfall std records:",
    len(rainfall_std)
)


# --------------------------------------------------
# Calculate 2024 anomalies
# --------------------------------------------------

evaluation_data = calculate_evaluation_anomalies(
    evaluation_data,
    temperature_baseline,
    rainfall_baseline,
    temperature_std,
    rainfall_std
)

print("\n2024 anomalies calculated!")
print("Evaluation rows:", len(evaluation_data))


# --------------------------------------------------
# Assess 2024 risk
# --------------------------------------------------

assessments = assess_all_weather_data(evaluation_data)

print("\n2024 WinterAid assessments created!")
print("Assessment rows:", len(assessments))

print("\nRisk distribution:")
print(assessments["Risk"].value_counts())

print("\nEvent distribution:")
print(assessments["Event"].value_counts())


# --------------------------------------------------
# Rank priority districts
# --------------------------------------------------

priority_list = rank_districts(assessments)

print("\nTop priority districts:")

print(
    priority_list[
        [
            "District",
            "State",
            "Month",
            "Risk",
            "Event",
            "Priority",
            "Resources"
        ]
    ].head(20)
)

# --------------------------------------------------
# Save assessment results
# --------------------------------------------------

OUTPUT_PATH = "data/WinterAid_2024_assessments.csv"

assessments.to_csv(
    OUTPUT_PATH,
    index=False
)

print("\nAssessment results saved!")
print("File:", OUTPUT_PATH)

# --------------------------------------------------
# Create district-level priority list
# --------------------------------------------------

district_priority = create_district_priority(assessments)

print("\nTop priority districts:")
print(district_priority.head(20))

district_priority.to_csv(
    "data/WinterAid_district_priority.csv",
    index=False
)

print("\nDistrict priority list saved!")
print("File: data/WinterAid_district_priority.csv")