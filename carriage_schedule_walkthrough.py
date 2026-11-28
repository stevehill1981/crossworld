"""Persistent independent-world autonomous carriage demo. Start harbor_demo.py on fresh saves."""
from gcp_client import GCP, federation_status
from barter_replenishment_http_test import play

if __name__=='__main__':
    c,h=GCP('http://127.0.0.1:8081'),GCP('http://127.0.0.1:8083')
    a,b=federation_status(c),federation_status(h)
    if a['authority'] not in b['peers'] or b['authority'] not in a['peers'] or a['authority']==b['authority']:
        raise SystemExit('Distinct mutually trusted authorities required.')
    if c.state()['version']!=4 or c.state()['turn']!=0 or h.state()['week']!=0 or a['transfers'] or b['transfers']:
        raise SystemExit('Fresh demo saves required. Existing saves left unchanged.')
    play(c,h,carriage_work=True,carriage_schedule=True)
    print('Continue at Steam /freight, /shipments, /citizen or /purchases; Haven / remains independent.')
