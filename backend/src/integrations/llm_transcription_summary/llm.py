import re
from fastapi import HTTPException
from langchain_groq import ChatGroq
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser

from src.utils.settings import settings



def _clean_for_tts(text: str) -> str:
    """
    Removes <think> blocks, markdown, bullets, emojis, brackets, and special characters
    while keeping native Indian scripts, letters, numbers, and natural pauses (. , ।).
    """
    without_think = re.sub(r"<think>.*?</think>", " ", text or "", flags=re.DOTALL)
    cleaned = re.sub(r"[*#_~`\"'“”‘’()\[\]{}<>/\\|@#$%^&+=:;!?-]+", " ", without_think)
    return re.sub(r"\s+", " ", cleaned).strip()


def _build_chain():
    if not settings.GROQ_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="GROQ_API_KEY is not configured in environment variables.",
        )

    llm = ChatGroq(
        api_key=settings.GROQ_API_KEY,
        model="openai/gpt-oss-20b",
        temperature=0.2,
        max_tokens=1024,
        reasoning_effort="low",
        reasoning_format="parsed",
        max_retries=2,
    )

    prompt = ChatPromptTemplate.from_messages([
        (
            "system",
            "You are FarmCall, a friendly local agricultural helper speaking to a farmer on a phone call.\n"
            "Convert the input advisory data into a simple, warm spoken script using the tone and style of the reference example included in the input.\n\n"
            "STRICT SPEECH AND TTS RULES:\n"
            "1. Write ONLY in {language}.\n"
            "2. Greet {farmer_name} warmly at the start and clearly mention {village_name}.\n"
            "3. Use very simple, everyday spoken words that any rural farmer can easily understand—no heavy bookish or technical words.\n"
            "4. Write as ONE smooth, continuous paragraph of 45 to 70 words.\n"
            "5. ZERO SPECIAL CHARACTERS: Do NOT use bullet points, numbers, asterisks, dashes, colons, brackets, quotes, emojis, line breaks, or symbols. Use ONLY normal words, commas, and full stops.\n"
            "6. End politely with Thank you in {language}.\n"
            "7. Output ONLY the final spoken script—no headings, labels, or English translations.",
        ),
        (
            "human",
            "Farmer Name: {farmer_name}\n"
            "Village Name: {village_name}\n"
            "Language: {language}\n\n"
            "{transcript}",
        ),
    ])

    return prompt | llm | StrOutputParser()


async def generate_voice_script(
    language: str,
    farmer_name: str,
    village_name: str,
    transcript: str,
) -> str:
    """
    Takes language, farmer_name, village_name, and transcript (advisory + example),
    and returns a clean, special-character-free, farmer-friendly script ready for TTS.
    """
    lang_key = language.strip().capitalize() if language else "English"
    chain = _build_chain()

    raw_script = await chain.ainvoke({
        "language": lang_key,
        "farmer_name": farmer_name,
        "village_name": village_name,
        "transcript": transcript,
    })

    cleaned_script = _clean_for_tts(raw_script)
    if not cleaned_script:
        raise HTTPException(
            status_code=502,
            detail="LLM returned an empty voice script",
        )
    return cleaned_script
