"""Play a producer, railway and retailer supply chain on a fresh local save."""
import argparse
from gcp_client import GCP
from shop_freight_http_test import play

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:8080')
    c=GCP(parser.parse_args().base)
    if c.state()['turn']!=0:raise SystemExit('Use a fresh standalone or steam save.')
    play(c)
    print('Continue at '+c.base+'/market; reopen the freight route and reauthorize Thomas\'s procurement to resume.')
