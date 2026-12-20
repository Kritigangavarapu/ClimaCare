import pandas as pd
import re

WEATHER_PATH = "data/WinterAid_weather_prepared.csv"
POPULATION_PATH = "data/population.csv"
OUTPUT_PATH = "data/WinterAid_population_matched.csv"


def clean_name(value):
    """Make district/state names comparable."""
    value = str(value).upper().strip()

    # Replace &, punctuation and separators with spaces
    value = value.replace("&", " AND ")
    value = value.replace("-", " ")
    value = value.replace("_", " ")

    # Remove extra spaces
    value = re.sub(r"[^A-Z0-9 ]", " ", value)
    value = re.sub(r"\s+", " ", value).strip()

    return value


# -----------------------------
# LOAD DATA
# -----------------------------

weather = pd.read_csv(WEATHER_PATH)
population = pd.read_csv(POPULATION_PATH)

print("Population columns:")
print(population.columns.tolist())

# -----------------------------
# CLEAN WEATHER DATA
# -----------------------------

weather["District_Clean"] = weather["District"].apply(clean_name)
weather["State_Clean"] = weather["STATE"].apply(clean_name)

# -----------------------------
# CLEAN POPULATION DATA
# -----------------------------

population["District_Clean"] = (
    population["District Name, State Letter Code"]
    .astype(str)
    .str.split(",")
    .str[0]
    .apply(clean_name)
)

population["State_Clean"] = (
    population["State Name"]
    .apply(clean_name)
)

# -----------------------------
# STATE NAME FIXES
# -----------------------------

state_aliases = {
    "ORISSA": "ODISHA",
    "UTTARANCHAL": "UTTARAKHAND",
    "PONDICHERRY": "PUDUCHERRY",
    "JAMMU AND KASHMIR": "JAMMU AND KASHMIR",
}

population["State_Clean"] = population["State_Clean"].replace(
    state_aliases
)

weather["State_Clean"] = weather["State_Clean"].replace(
    state_aliases
)

# -----------------------------
# DISTRICT NAME FIXES
# -----------------------------

district_aliases = {
    "DEVBHUMI_DWARKA": "DEV BHOOMI DWARKA",
    "AMBEDKARNAGAR": "AMBEDKAR NAGAR",
    "ANUGUL": "ANGUL",
    "BOLANGIR_(BALANGIR)": "BOLANGIR",
    "BALASORE_(BALESHWAR)": "BALASORE",
    "BALODA_BAZAR": "BALODA BAZAR",
    "BANAS_KANTHA": "BANASKANTHA",
    "BARAGARH": "BARGARH",
    "BENGALURU_RURAL": "BANGALORE RURAL",
    "BENGALURU_URBAN": "BANGALORE URBAN",
    "CHAMARAJANAGAR": "CHAMARAJNAGAR",
    "CHIK_BALLAPUR": "CHIKKABALLAPURA",
    "CHIKKAMAGALURU": "CHIKMAGALUR",
    "CHITTAURGARH": "CHITTORGARH",
    "Y_S_R_KADAPA": "YSR",
    "DAKSHIN_BASTAR_DANTEWADA": "DANTEWADA",
    "DAVANGERE": "DAVANAGERE",
    "DHAULPUR": "DHOLPUR",
    "EAST_NIMAR": "KHANDWA",
    "GAUTAMBUDHNAGAR": "GAUTAM BUDDHA NAGAR",
    "GAZIPUR": "GHAZIPUR",
    "JAGATSINGHPUR": "JAGATSINGHAPUR",
    "JALOR": "JALORE",
    "JHUNJHUNUN": "JHUNJHUNU",
    "UTTAR_BASTAR_KANKER": "KANKER",
    "KANPUR": "KANPUR NAGAR",
    "KASGANJ": "KANSHIRAM NAGAR",
    "KENDRAPARHA": "KENDRAPARA",
    "KEONJHAR_(KENDUJHAR)": "KEONJHAR",
    "KHERI": "LAKHIMPUR KHERI",
    "KODARMA": "KODERMA",
    "KOREA": "KORIYA",
    "NABARANGAPUR": "NABARANGPUR",
    "NARAINPUR": "NARAYANPUR",
    "POTTI_SRIRAMULU_NELLORE": "NELLORE",
    "NIMACH": "NEEMUCH",
    "PANCH_MAHALS": "PANCHMAHAL",
    "PATTANAMTHITTA": "PATHANAMTHITTA",
    "RAJ_NANDGAON": "RAJNANDGAON",
    "RAJ_SAMAND": "RAJSAMAND",
    "RAMANAGARAM": "RAMANAGARA",
    "SABAR_KANTHA": "SABARKANTHA",
    "SANTKABIRNAGAR": "SANT KABIR NAGAR",
    "SHAHADRA": "SHAHDARA",
    "SHRAWASTI": "SHRAVASTI",
    "SIDDHARTHNAGAR": "SIDDHARTH NAGAR",
    "SUBARNAPUR": "SONEPUR",
    "UNOKOTI": "UNAKOTI",
    "WEST_NIMAR": "KHARGONE",
    "BAUDH_(BAUDA)": "BOUDH",
    "PUNCH": "POONCH",
    "PRAYAGRAJ": "ALLAHABAD",
    "BANDIPURA": "BANDIPORE",
    "RIASI": "REASI",
    "SHUPIYAN": "SHOPIAN",
    "NIVARI": "NIWARI",
    "MAHESANA": "MEHSANA",
    "ALIPUR_DUAR": "ALIPURDUAR",
    "AMARAVATI": "AMRAVATI",
    "KAIMUR": "BHABUA",
    "PAREN": "PEREN",
    "FIROZPUR": "FEROZEPUR",
    "GURUGRAM": "GURGAON",
    "HUGLI": "HOOGHLY",
    "JAHANABAD": "JEHANABAD",
    "LAHUL_&_SPITI": "LAHAUL AND SPITI",
    "MALDAH": "MALDA",
    "MEWAT": "NUH",
    "SRI_MUKTSAR_SAHIB": "MUKTSAR",
    "PAPUMPARE": "PAPUM PARE",
    "PURULIYA": "PURULIA",
    "RAYGAD": "RAIGAD",
    "SARAN": "CHAPRA",
    "NONEI": "NONEY",
    "PASCHIM_BARDDHAMAN": "PASCHIM BARDHAMAN",
    "KUMURAM_BHEEM": "KOMARAM BHEEM",
    "YADADRI_BHUVANAGIRI": "YADADRI BHUVANAGIRI",
    "JAYASHANKAR_BHUPALAPALLY": "JAYASHANKAR BHUPALPALLY",
    "RANJANNA_SIRCILLA": "RAJANNA SIRCILLA",
    "KALLAKKURICHI": "KALLAKURICHI",
    "RANIPPETTAI": "RANIPET",
    "TENI": "THENI",
    "VILLUPURAM": "VILUPPURAM",
    "KAMRUP_METRO": "KAMRUP METROPOLITAN",
    "SIBSAGAR": "SIVASAGAR",
    "SOUTH_SALMARA_MANCACHAR": "SOUTH SALMARA MANKACHAR",
}

population["District_Clean"] = population["District_Clean"].replace(
    district_aliases
)

weather["District_Clean"] = weather["District_Clean"].replace(
    district_aliases
)

# -----------------------------
# REMOVE DUPLICATE POPULATION KEYS
# -----------------------------

population = population.drop_duplicates(
    subset=["District_Clean", "State_Clean"],
    keep="first"
)

# -----------------------------
# MATCH
# -----------------------------

population_lookup = population[
    [
        "District_Clean",
        "State_Clean",
        "District Population"
    ]
]

matched = weather.merge(
    population_lookup,
    on=["District_Clean", "State_Clean"],
    how="left"
)

# -----------------------------
# RESULTS
# -----------------------------

matched_count = matched["District Population"].notna().sum()
unmatched_count = matched["District Population"].isna().sum()

print("\nMATCHING RESULT")
print("----------------")
print("Weather rows:", len(weather))
print("Weather districts:", weather[["District", "STATE"]].drop_duplicates().shape[0])
print("Matched rows:", matched_count)
print("Unmatched rows:", unmatched_count)

print("\nSAMPLE MATCHES")
print("----------------")
print(
    matched[
        ["District", "STATE", "District Population"]
    ]
    .drop_duplicates()
    .head(20)
    .to_string(index=False)
)

# -----------------------------
# SHOW UNMATCHED
# -----------------------------

unmatched = matched[
    matched["District Population"].isna()
][["ID", "District", "STATE"]].drop_duplicates()

print("\nUNMATCHED DISTRICTS")
print("-------------------")
print(unmatched.to_string(index=False))

# -----------------------------
# SAVE
# -----------------------------

matched = matched.drop(
    columns=["District_Clean", "State_Clean"]
)

matched.to_csv(
    OUTPUT_PATH,
    index=False
)

print("\nSaved:")
print(OUTPUT_PATH)