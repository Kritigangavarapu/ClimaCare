import pandas as pd

REQUIREMENTS_PATH = "data/WinterAid_resource_requirements.csv"
INVENTORY_PATH = "data/resources.csv"
PRIORITY_PATH = "data/WinterAid_district_priority.csv"
OUTPUT_PATH = "data/WinterAid_allocation.csv"


# -----------------------------
# LOAD DATA
# -----------------------------

requirements = pd.read_csv(REQUIREMENTS_PATH)
inventory = pd.read_csv(INVENTORY_PATH)
priority = pd.read_csv(PRIORITY_PATH)


# -----------------------------
# PREPARE PRIORITY
# -----------------------------

priority = priority[
    [
        "District",
        "State",
        "Priority_Score"
    ]
].drop_duplicates(
    subset=["District", "State"]
)


requirements = requirements.merge(
    priority,
    on=["District", "State"],
    how="left"
)

requirements["Priority_Score"] = (
    requirements["Priority_Score"]
    .fillna(0)
)


# -----------------------------
# COMBINE REQUIREMENTS
# -----------------------------

requirements = (
    requirements
    .groupby(
        [
            "District",
            "State",
            "Risk",
            "Event",
            "Estimated_People_At_Risk",
            "Resource",
            "Priority_Score"
        ],
        as_index=False
    )
    ["Required_Quantity"]
    .sum()
)


# -----------------------------
# PREPARE INVENTORY
# -----------------------------

inventory = (
    inventory
    .groupby(
        [
            "District",
            "State",
            "Resource"
        ],
        as_index=False
    )
    ["Available_Quantity"]
    .sum()
)


# Create lookup for district inventory
inventory_lookup = {}

for _, row in inventory.iterrows():

    key = (
        row["District"],
        row["State"],
        row["Resource"]
    )

    inventory_lookup[key] = row["Available_Quantity"]


# -----------------------------
# STEP 1
# LOCAL ALLOCATION
# -----------------------------

requirements["Local_Available"] = requirements.apply(
    lambda row: inventory_lookup.get(
        (
            row["District"],
            row["State"],
            row["Resource"]
        ),
        0
    ),
    axis=1
)


requirements["Local_Allocated"] = requirements[
    ["Required_Quantity", "Local_Available"]
].min(axis=1)


requirements["Remaining_Need"] = (
    requirements["Required_Quantity"]
    - requirements["Local_Allocated"]
)


# Track remaining inventory
remaining_inventory = inventory_lookup.copy()


for _, row in requirements.iterrows():

    key = (
        row["District"],
        row["State"],
        row["Resource"]
    )

    remaining_inventory[key] = (
        remaining_inventory.get(key, 0)
        - row["Local_Allocated"]
    )


# -----------------------------
# STEP 2
# SAME-STATE REDISTRIBUTION
# -----------------------------

requirements["Redistributed_Quantity"] = 0


for resource in requirements["Resource"].unique():

    resource_rows = requirements[
        requirements["Resource"] == resource
    ]

    for state in resource_rows["State"].unique():

        state_rows = requirements[
            (requirements["Resource"] == resource)
            & (requirements["State"] == state)
        ].copy()

        # Districts with unmet need
        needy = state_rows[
            state_rows["Remaining_Need"] > 0
        ].sort_values(
            "Priority_Score",
            ascending=False
        )

        # Districts with remaining surplus
        suppliers = state_rows[
            state_rows.apply(
                lambda row:
                remaining_inventory.get(
                    (
                        row["District"],
                        row["State"],
                        row["Resource"]
                    ),
                    0
                ) > 0,
                axis=1
            )
        ].copy()

        for needy_index, needy_row in needy.iterrows():

            need = needy_row["Remaining_Need"]

            if need <= 0:
                continue

            for supplier_index, supplier_row in suppliers.iterrows():

                supplier_key = (
                    supplier_row["District"],
                    supplier_row["State"],
                    resource
                )

                surplus = remaining_inventory.get(
                    supplier_key,
                    0
                )

                if surplus <= 0:
                    continue

                transfer = min(
                    need,
                    surplus
                )

                requirements.loc[
                    needy_index,
                    "Redistributed_Quantity"
                ] += transfer

                remaining_inventory[
                    supplier_key
                ] -= transfer

                need -= transfer

                if need <= 0:
                    break


# -----------------------------
# FINAL CALCULATIONS
# -----------------------------

requirements["Allocated_Quantity"] = (
    requirements["Local_Allocated"]
    + requirements["Redistributed_Quantity"]
)


requirements["Unmet_Quantity"] = (
    requirements["Required_Quantity"]
    - requirements["Allocated_Quantity"]
)


requirements["Allocation_Percentage"] = (
    requirements["Allocated_Quantity"]
    / requirements["Required_Quantity"]
    * 100
)


requirements["Allocation_Percentage"] = (
    requirements["Allocation_Percentage"]
    .fillna(0)
    .round(2)
)


# -----------------------------
# SAVE FINAL RESULT
# -----------------------------

final_columns = [
    "District",
    "State",
    "Risk",
    "Event",
    "Estimated_People_At_Risk",
    "Resource",
    "Required_Quantity",
    "Local_Available",
    "Local_Allocated",
    "Redistributed_Quantity",
    "Allocated_Quantity",
    "Unmet_Quantity",
    "Allocation_Percentage"
]


requirements = requirements[final_columns]


requirements.to_csv(
    OUTPUT_PATH,
    index=False
)


# -----------------------------
# SUMMARY
# -----------------------------

print("Final resource allocation completed!")
print("Saved:", OUTPUT_PATH)

print("\nTotal required:")
print(
    requirements["Required_Quantity"].sum()
)

print("\nTotal allocated:")
print(
    requirements["Allocated_Quantity"].sum()
)

print("\nTotal unmet:")
print(
    requirements["Unmet_Quantity"].sum()
)

print("\nOverall allocation percentage:")

total_required = requirements["Required_Quantity"].sum()
total_allocated = requirements["Allocated_Quantity"].sum()

if total_required > 0:

    print(
        round(
            total_allocated
            / total_required
            * 100,
            2
        ),
        "%"
    )

print("\nSample:")
print(
    requirements.head(20)
)