from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

IST = timezone(timedelta(hours=5, minutes=30))

REGIONAL_EXAMPLES = {
    "English": (
        "Good morning Selvam. Rain is expected this evening in Singarapuram. "
        "Please complete pesticide spraying in the morning itself, because evening rain will wash it away. "
        "Cover your harvested crops and keep field drainage channels clear so water does not collect. "
        "Thank you."
    ),
    "Telugu": (
        "శుభోదయం సెల్వం గారు. సింగారపురంలో ఈ రోజు సాయంత్రం వర్షం వచ్చే అవకాశం ఉంది. "
        "కాబట్టి ఉదయాన్నే మందు పిచికారీ పూర్తి చేయండి. "
        "కోసిన పంటను కప్పి ఉంచి, పొలంలో నీరు నిలవకుండా కాలువలను శుభ్రంగా ఉంచండి. "
        "ధన్యవాదాలు."
    ),
    "Tamil": (
        "வணக்கம் செல்வம் அண்ணா. இன்று சிங்காரபுரம் பகுதியில் மழை வர வாய்ப்பு உள்ளது. "
        "அதனால் மருந்து தெளிப்பதை காலையிலேயே முடித்து விடுங்கள். "
        "அறுவடை செய்த பயிர்களை மூடி வைத்து, வயலில் தண்ணீர் தேங்காமல் பார்த்துக் கொள்ளுங்கள். "
        "நன்றி."
    ),
    "Hindi": (
        "नमस्ते रमेश जी। आज शाम आपके गांव में बारिश होने की संभावना है। "
        "इसलिए सुबह ही दवा का छिड़काव पूरा कर लें। "
        "कटी हुई फसल को ढककर रखें और खेत में पानी जमा न होने दें। "
        "धन्यवाद।"
    ),
    "Kannada": (
        "ಶುಭೋದಯ ರಮೇಶ್ ಅವರೆ. ಇಂದು ಸಂಜೆ ನಿಮ್ಮ ಗ್ರಾಮದಲ್ಲಿ ಮಳೆ ಬೀಳುವ ಸಾಧ್ಯತೆ ಇದೆ. "
        "ಆದ್ದರಿಂದ ಬೆಳಿಗ್ಗೆಯೇ ಔಷಧಿ ಸಿಂಪಡಿಸುವ ಕೆಲಸ ಮುಗಿಸಿಕೊಳ್ಳಿ. "
        "ಕೊಯ್ಲು ಮಾಡಿದ ಬೆಳೆಗಳನ್ನು ಮುಚ್ಚಿ ಇಟ್ಟು, ಹೊಲದಲ್ಲಿ ನೀರು ನಿಲ್ಲದಂತೆ ನೋಡಿಕೊಳ್ಳಿ. "
        "ಧನ್ಯವಾದಗಳು."
    ),
    "Malayalam": (
        "സുപ്രഭാതം രമേഷ് ചേട്ടാ. ഇന്ന് വൈകുന്നേരം നിങ്ങളുടെ ഗ്രാമത്തിൽ മഴയ്ക്ക് സാധ്യതയുണ്ട്. "
        "അതിനാൽ രാവിലെ തന്നെ മരുന്ന് തളിക്കൽ പൂർത്തിയാക്കുക. "
        "വിളകൾ മൂടി സൂക്ഷിക്കുകയും വയലിൽ വെള്ളം കെട്ടിക്കിടക്കാതിരിക്കാൻ ശ്രദ്ധിക്കുകയും ചെയ്യുക. "
        "നന്ദി."
    ),
}
WEEKLY_REGIONAL_EXAMPLES = {
    "English": (
        "Good morning Selvam. This week in Singarapuram, rain is expected on Wednesday and Thursday, "
        "with temperatures ranging between 21°C and 32°C. "
        "Plan pesticide spraying on dry days, keep harvested crops covered before rain arrives, "
        "and keep field drainage channels clear. Thank you."
    ),
    "Telugu": (
        "శుభోదయం సెల్వం గారు. ఈ వారం సింగారపురంలో బుధవారం, గురువారం వర్షం వచ్చే అవకాశం ఉంది, "
        "మరియు ఉష్ణోగ్రతలు 21°C నుండి 32°C మధ్య ఉంటాయి. "
        "పొడి రోజులలో మందు పిచికారీ ప్లాన్ చేసుకోండి, వర్షానికి ముందే కోసిన పంటను కప్పి ఉంచండి, "
        "మరియు పొలంలో నీరు నిలవకుండా కాలువలను శుభ్రంగా ఉంచండి. ధన్యవాదాలు."
    ),
    "Tamil": (
        "வணக்கம் செல்வம் அண்ணா. இந்த வாரம் சிங்காரபுரத்தில் புதன் மற்றும் வியாழன் கிழமைகளில் மழை வர வாய்ப்பு உள்ளது, "
        "மேலும் வெப்பநிலை 21°C முதல் 32°C வரை இருக்கும். "
        "மழை இல்லாத நாட்களில் மருந்து தெளிப்பதைத் திட்டமிடுங்கள், மழை வருவதற்கு முன்பு அறுவடை செய்த பயிர்களை மூடி வையுங்கள், "
        "மற்றும் வயல் வடிகால் வாய்க்கால்களை சுத்தமாக வைத்திருங்கள். நன்றி."
    ),
    "Hindi": (
        "नमस्ते रमेश जी। इस सप्ताह आपके गांव में बुधवार और गुरुवार को बारिश होने की संभावना है, "
        "और तापमान 21°C से 32°C के बीच रहेगा। "
        "सूखे दिनों में दवा के छिड़काव की योजना बनाएं, बारिश से पहले कटी हुई फसल को ढककर रखें, "
        "और खेत की जल निकासी नालियों को साफ रखें। धन्यवाद।"
    ),
    "Kannada": (
        "ಶುಭೋದಯ ರಮೇಶ್ ಅವರೆ. ಈ ವಾರ ನಿಮ್ಮ ಗ್ರಾಮದಲ್ಲಿ ಬುಧವಾರ ಮತ್ತು ಗುರುವಾರ ಮಳೆ ಬೀಳುವ ಸಾಧ್ಯತೆ ಇದೆ, "
        "ಮತ್ತು ತಾಪಮಾನವು 21°C ನಿಂದ 32°C ನಡುವೆ ಇರುತ್ತದೆ. "
        "ಒಣ ದಿನಗಳಲ್ಲಿ ಔಷಧಿ ಸಿಂಪಡಿಸುವುದನ್ನು ಯೋಜಿಸಿ, ಮಳೆ ಬರುವ ಮುನ್ನ ಕೊಯ್ಲು ಮಾಡಿದ ಬೆಳೆಗಳನ್ನು ಮುಚ್ಚಿ ಇಡಿ, "
        "ಮತ್ತು ಹೊಲದ ನೀರು ಹರಿದು ಹೋಗುವ ಕಾಲುವೆಗಳನ್ನು ಸ್ವಚ್ಛವಾಗಿಡಿ. ಧನ್ಯವಾದಗಳು."
    ),
    "Malayalam": (
        "സുപ്രഭാതം രമേഷ് ചേട്ടാ. ഈ ആഴ്ച നിങ്ങളുടെ ഗ്രാമത്തിൽ ബുധൻ, വ്യാഴം ദിവസങ്ങളിൽ മഴയ്ക്ക് സാധ്യതയുണ്ട്, "
        "കൂടാതെ താപനില 21°C മുതൽ 32°C വരെയായിരിക്കും. "
        "മഴയില്ലാത്ത ദിവസങ്ങളിൽ മരുന്ന് തളിക്കാൻ ആസൂത്രണം ചെയ്യുക, മഴ വരുന്നതിനു മുൻപ് കൊയ്ത വിളകൾ മൂടി സൂക്ഷിക്കുക, "
        "കൂടാതെ പാടത്തെ നീരൊഴുക്ക് ചാലുകൾ വൃത്തിയായി സൂക്ഷിക്കുക. നന്ദി."
    ),
}


def attach_regional_example(
    summary_data: str,
    language: str = "English",
    is_weekly: bool = False,
) -> str:
    """Bundles the raw weather advisory with the matching regional voice example for the LLM."""
    lang_key = language.strip().capitalize() if language else "English"
    examples_map = WEEKLY_REGIONAL_EXAMPLES if is_weekly else REGIONAL_EXAMPLES
    example = examples_map.get(lang_key, examples_map["English"])
    return f"ADVISORY DATA:\n{summary_data}\n\nREFERENCE EXAMPLE ({lang_key}):\n{example}"


def evaluate_emergency_rain_alert(
    weather_data: Dict[str, Any],
    language: str = "English",
    target_date_str: Optional[str] = None,
) -> Dict[str, Any]:
    """
    MODE 1: Emergency Daily Rain Alert.
    Runs daily, but returns {'should_call': False} unless rain is expected today.
    Covers strictly: Pesticide Spraying, Crop Cover, and Field Drainage.
    """
    hourly = weather_data.get("hourly", [])
    daily = weather_data.get("weekly", [])

    today_ist = (
        datetime.now(IST).date()
        if not target_date_str
        else datetime.strptime(target_date_str, "%Y-%m-%d").date()
    )
    today_str = today_ist.isoformat()
    tomorrow_str = (today_ist + timedelta(days=1)).isoformat()

    rain_phases = {
        "morning": False,    # 06:00 - 11:59 IST
        "afternoon": False,  # 12:00 - 14:59 IST
        "evening": False,    # 15:00 - 18:59 IST
        "night": False,      # 19:00 - 05:59 (Next day) IST
    }
    peak_intensity = 0.0

    for item in hourly:
        raw_time = item.get("time")
        if not raw_time:
            continue

        intensity = item.get("rainIntensity") or 0.0
        prob = item.get("precipitationProbability") or 0

        if intensity < 0.1 and prob < 60:
            continue

        peak_intensity = max(peak_intensity, intensity)
        ist_dt = datetime.fromisoformat(raw_time.replace("Z", "+00:00")).astimezone(IST)
        date_str = ist_dt.date().isoformat()
        hour = ist_dt.hour

        if date_str == today_str:
            if 6 <= hour <= 11:
                rain_phases["morning"] = True
            elif 12 <= hour < 15:
                rain_phases["afternoon"] = True
            elif 15 <= hour <= 18:
                rain_phases["evening"] = True
            elif hour > 18:
                rain_phases["night"] = True
        elif date_str == tomorrow_str and hour < 6:
            rain_phases["night"] = True

    if not any(rain_phases.values()):
        return {"should_call": False, "call_type": "EMERGENCY_RAIN"}

    today_rain_mm = (daily[0].get("rainAccumulationSum") or 0.0) if daily else 0.0
    is_heavy_rain = peak_intensity >= 2.5 or today_rain_mm >= 10.0

    # 1. Pesticide Spraying
    m, a, e = rain_phases["morning"], rain_phases["afternoon"], rain_phases["evening"]
    if not m and not a and e:
        spray = "Complete pesticide spraying in the morning or afternoon; avoid spraying in the evening due to rain."
    elif m and not a and not e:
        spray = "Do not spray in the morning due to rain; spray in the afternoon or evening once leaves dry."
    elif not m and not a and not e and rain_phases["night"]:
        spray = "Safe to spray during the day, as rain is expected only at night."
    else:
        spray = "Do not spray pesticides today—rain will wash the medicine away."

    # 2. Crop Cover & 3. Field Drainage
    if is_heavy_rain:
        protection = (
            "Heavy rain is expected. Cover harvested crops tightly and clear all field drainage channels immediately to prevent waterlogging."
        )
    else:
        protection = (
            "Rain is expected today. Cover harvested crops and keep field drainage channels clear so water does not stagnate."
        )

    summary_data = f"{spray} {protection}"
    return {
        "should_call": True,
        "call_type": "EMERGENCY_RAIN",
        "is_heavy_rain": is_heavy_rain,
        "rain_phases": rain_phases,
        "summary_data": summary_data,
        "transcript": attach_regional_example(summary_data, language, is_weekly=True),
    }


def build_monday_weekly_outlook(
    weather_data: Dict[str, Any],
    language: str = "English",
) -> Dict[str, Any]:
    """
    MODE 2: Scheduled Monday Morning Weekly Outlook (Runs every Monday across all seasons).
    Summarizes the upcoming days from Tomorrow.io's daily timeline.
    """
    daily = weather_data.get("weekly", [])
    if not daily:
        return {"should_call": False, "call_type": "WEEKLY_OUTLOOK"}

    rainy_days = []
    min_temps = []
    max_temps = []

    for day in daily:
        raw_time = day.get("time")
        if not raw_time:
            continue

        ist_dt = datetime.fromisoformat(raw_time.replace("Z", "+00:00")).astimezone(IST)
        day_name = ist_dt.strftime("%A")

        rain_mm = day.get("rainAccumulationSum") or 0.0
        rain_prob = day.get("precipitationProbabilityMax") or 0
        if rain_mm >= 0.5 or rain_prob >= 50:
            rainy_days.append(day_name)

        if day.get("temperatureMin") is not None:
            min_temps.append(day["temperatureMin"])
        if day.get("temperatureMax") is not None:
            max_temps.append(day["temperatureMax"])

    temp_low = round(min(min_temps)) if min_temps else None
    temp_high = round(max(max_temps)) if max_temps else None

    if not rainy_days:
        rain_summary = (
            "This week looks completely dry and clear with no rain expected. "
            "It is a good week for scheduled pesticide spraying, harvesting, and sun-drying crops."
        )
    else:
        days_list = ", ".join(rainy_days)
        rain_summary = (
            f"Rain is expected on {days_list}. "
            "Plan pesticide spraying on the dry days, keep harvested crops covered before rain arrives, and ensure field drainage channels stay clear."
        )

    temp_summary = (
        f"Temperatures this week will range between {temp_low}°C and {temp_high}°C."
        if temp_low is not None and temp_high is not None
        else ""
    )

    summary_data = f"{rain_summary} {temp_summary}".strip()
    return {
        "should_call": True,
        "call_type": "WEEKLY_OUTLOOK",
        "rainy_days": rainy_days,
        "summary_data": summary_data,
        "transcript": attach_regional_example(summary_data, language, is_weekly=True),
    }


def prepare_llm_transcript(
    weather_data: Dict[str, Any],
    language: str = "English",
    is_test: bool = False,
    include_weekly: bool = False,
) -> Dict[str, Any]:
    """
    Single entry point for controllers.py:
    - Evaluates today's emergency rain alert.
    - Optionally merges the Monday weekly outlook (deduplicating calls on rainy Mondays).
    - In test mode, provides a sample rain advisory if today is dry so TTS/call testing works anytime.
    """
    rain_res = evaluate_emergency_rain_alert(weather_data, language=language)
    weekly_res = build_monday_weekly_outlook(weather_data, language=language) if include_weekly else {"should_call": False}

    parts = []
    if rain_res.get("should_call"):
        parts.append(rain_res["summary_data"])
    elif is_test and not include_weekly:
        parts.append(
            "Rain is expected this evening. Complete pesticide spraying in the morning, cover harvested crops, and keep field drainage clear."
        )

    if weekly_res.get("should_call"):
        parts.append(weekly_res["summary_data"])

    if not parts:
        return {"should_call": False}

    combined_summary = " ".join(parts)
    return {
        "should_call": True,
        "rain_detected_today": rain_res.get("should_call", False),
        "summary_data": combined_summary,
        "transcript": attach_regional_example(
            combined_summary,
            language,
            is_weekly=include_weekly,
        ),
    }