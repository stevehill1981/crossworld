"""Play a fresh Crossworld economy through the local HTTP protocol."""
import argparse
from gcp_client import GCP
from household_private_http_test import play

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:8080')
    c=GCP(parser.parse_args().base)
    s=c.state()
    if s['turn']!=0 or s.get('fiscal') or not any(p['id']=='person-ash' for p in s['citizens']):
        raise SystemExit('Use a fresh standalone or steam save.')
    p=play(c)
    print(f"{p['name']} remains an ordinary worker; private heating is now opted out, with municipal heating still enabled.")
    print('Continue at '+c.base+'/citizen (Ada) or '+c.base+'/market (Ellen). Reauthorize private heating and post more household-enabled coal to continue.')
if __name__=='__main__':main()
