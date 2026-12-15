import httpx
from typing import Optional, Tuple
from src.utils.settings import settings

LOCATIONIQ_SEARCH_URL = "https://us1.locationiq.com/v1/search"


def get_coordinates(address: str) -> Tuple[Optional[float], Optional[float]]:
    """Resolve an address string to (latitude, longitude) using LocationIQ."""
    if not address or not address.strip() or not settings.LOCATIONIQ_API_KEY:
        return None, None

    params = {
        "key": settings.LOCATIONIQ_API_KEY,
        "q": address.strip(),
        "format": "json",
        "limit": 1,
    }

    try:
        response = httpx.get(LOCATIONIQ_SEARCH_URL, params=params, timeout=5.0)
        response.raise_for_status()
        data = response.json()

        if isinstance(data, list) and data:
            return float(data[0]["lat"]), float(data[0]["lon"])
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        return None, None

    return None, None