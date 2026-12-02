import pytest

import gamepad_pico


def test_retired_gamepad_points_to_hm10():
    with pytest.raises(RuntimeError, match="HM10Controller"):
        gamepad_pico.GamePad()
