"""Physical model of NORMAL transformer behaviour (SIMULATED).

Shared by the sensor simulator and by the ML training script so the model is
trained on exactly the kind of "healthy" data the simulator produces.
Everything here is synthetic and for demonstration only.
"""
import numpy as np
import pandas as pd

NOMINAL_V = 415.0
RATED_I = 200.0
SQRT3 = 1.7320508
FEATURES = ["voltage", "current", "temperature", "power_kw"]


def calc_power_kw(voltage: float, current: float, pf: float = 0.92) -> float:
    return SQRT3 * voltage * current * pf / 1000.0


def temp_for_load(load_factor, ambient=30.0):
    """Steady-state winding temperature (°C) for a given load factor (0-1)."""
    return ambient + 45.0 * np.power(load_factor, 1.5)


def generate_normal_samples(n: int = 8000, seed: int = 42) -> pd.DataFrame:
    """Independent healthy samples across the whole normal load range."""
    rng = np.random.default_rng(seed)
    lf = rng.uniform(0.40, 0.90, n)
    v = rng.normal(NOMINAL_V, 2.5, n)
    i = RATED_I * lf + rng.normal(0, 4.0, n)
    pf = rng.normal(0.92, 0.015, n)
    ambient = rng.normal(30.0, 3.0, n)
    t = temp_for_load(lf, ambient) + rng.normal(0, 1.5, n)
    p = SQRT3 * v * i * pf / 1000.0
    return pd.DataFrame({"voltage": v, "current": i, "temperature": t, "power_kw": p})
