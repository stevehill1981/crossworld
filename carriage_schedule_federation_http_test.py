"""Optional local carriage earnings compose with unchanged independent Haven settlement."""
import tempfile
from pathlib import Path
from federation_test import World
from harbor_test import Harbor
from barter_replenishment_http_test import play

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as d:
        w,h=World(Path(d),'steam'),Harbor(Path(d));w.trust(h);h.trust(w)
        try:
            w.start();h.start();play(w.client,h.client,w.restart,h.restart,carriage_work=True,carriage_schedule=True);w.restart();h.restart()
        finally:w.stop();h.stop()
