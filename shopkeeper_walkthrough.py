"""Run a local producer/shop/household chain on a fresh save."""
import argparse
from gcp_client import GCP
from shopkeeper_http_test import play

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:8080')
    c=GCP(parser.parse_args().base)
    if c.state()['turn']!=0:raise SystemExit('Use a fresh standalone or steam save.')
    play(c)
    print('Continue at '+c.base+'/market; take control of Thomas, restock the mine listing and reauthorize retail and procurement to resume.')
