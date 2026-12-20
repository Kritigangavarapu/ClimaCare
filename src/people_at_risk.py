import pandas as pd

ASSESSMENT_PATH = "data/WinterAid_2024_assessments.csv"
POPULATION_PATH = "data/WinterAid_population_matched.csv"
OUTPUT_PATH = "data/WinterAid_people_at_risk.csv"


# Load files
assessments = pd.read_csv(ASSESSMENT_PATH)
population = pd.read_csv(POPULATION_PATH)


# Keep one population value per district
population_lookup = (
    population[
        ["District", "STATE", "District Population"]
    ]
    .drop_duplicates(
        subset=["District", "STATE"]
    )
)


# Add population to the 2024 assessment data
data = assessments.merge(
    population_lookup,
    left_on=["District", "State"],
    right_on=["District", "STATE"],
    how="left"
)


# Calculate exposure
def exposure_factor(risk):
    if risk == "HIGH":
        return 0.40
    if risk == "MEDIUM":
        return 0.15
    return 0.00


data["Exposure_Factor"] = data["Risk"].apply(exposure_factor)


# Calculate estimated people at risk
data["Estimated_People_At_Risk"] = (
    data["District Population"]
    * data["Exposure_Factor"]
)


data["Estimated_People_At_Risk"] = (
    data["Estimated_People_At_Risk"]
    .fillna(0)
    .round()
    .astype(int)
)


# Remove duplicate STATE column
data = data.drop(columns=["STATE"])


# Save
data.to_csv(OUTPUT_PATH, index=False)


print("People-at-risk calculation completed!")
print("Saved:", OUTPUT_PATH)

print("\nSample:")
print(
    data[
        [
            "District",
            "State",
            "Risk",
            "Event",
            "District Population",
            "Exposure_Factor",
            "Estimated_People_At_Risk"
        ]
    ].head(20)
)