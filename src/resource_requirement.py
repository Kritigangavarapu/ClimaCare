import pandas as pd

INPUT_PATH = "data/WinterAid_people_at_risk.csv"
OUTPUT_PATH = "data/WinterAid_resource_requirements.csv"

data = pd.read_csv(INPUT_PATH)


# Planning assumptions:
# estimated resource units needed per person at risk
COVERAGE_FACTORS = {
    "Blankets": 0.7,
    "Warm Clothing": 1.0,
    "Heating Support": 0.3,

    "Drinking Water": 2.0,
    "Cooling Support": 0.5,
    "ORS": 0.5,

    "Emergency Supplies": 0.5,
    "Shelter Support": 0.3,
    "Rain Protection": 0.5
}


def get_required_resources(row):
    people = row["Estimated_People_At_Risk"]
    event = row["Event"]

    if people <= 0:
        return {}

    if event == "Cold":
        resources = [
            "Blankets",
            "Warm Clothing",
            "Heating Support"
        ]

    elif event == "Heat":
        resources = [
            "Drinking Water",
            "Cooling Support",
            "ORS"
        ]

    elif event == "Heavy Rainfall":
        resources = [
            "Emergency Supplies",
            "Shelter Support",
            "Rain Protection"
        ]

    else:
        return {}

    return {
        resource: round(people * COVERAGE_FACTORS[resource])
        for resource in resources
    }


data["Resource_Requirements"] = data.apply(
    get_required_resources,
    axis=1
)


# Convert the dictionary into individual resource rows
requirements = []

for _, row in data.iterrows():

    for resource, quantity in row["Resource_Requirements"].items():

        requirements.append({
            "District": row["District"],
            "State": row["State"],
            "Month": row["Month"],
            "Risk": row["Risk"],
            "Event": row["Event"],
            "Estimated_People_At_Risk":
                row["Estimated_People_At_Risk"],
            "Resource": resource,
            "Required_Quantity": quantity
        })


requirements = pd.DataFrame(requirements)


requirements.to_csv(
    OUTPUT_PATH,
    index=False
)


print("Resource requirement calculation completed!")
print("Saved:", OUTPUT_PATH)

print("\nSample:")
print(requirements.head(20))