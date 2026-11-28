"""A five-week citizen scenario for a fresh, running Crossworld Node world."""
import argparse
from gcp_client import GCP

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--base',default='http://127.0.0.1:8080');args=ap.parse_args()
    c=GCP(args.base);s=c.state();citizen='person-ash'
    if s['turn'] != 0 or s.get('fiscal'):
        raise SystemExit('Use a fresh save for this walkthrough.')
    if not any(p['id']==citizen for p in s['citizens']): raise SystemExit('Use a standalone or steam world with Ashwick.')
    def cmd(actor,kind,**fields):
        r=c.command(actor,kind,**fields)
        if not r['ok']: raise SystemExit(f'{actor}/{kind}: {r}')
    cmd('treasury','enable-circular');opening=c.fiscal()['money']
    for kind,fields in [('take-control',{}),('rent-home',{}),('choose-goal',{'goal':'security'}),('set-household-budget',{'enabled':True,'savingsGoal':5,'maxHeatPrice':3}),('release',{})]:
        cmd('citizen',kind,citizen=citizen,**fields)
    for _ in range(5):
        cmd('clock','advance');p=next(p for p in c.state()['citizens'] if p['id']==citizen);b=p['householdBudget'];l=b['last']
        print(f"Week {l['week']}: {l['outcome']}, cash {p['cash']}, savings plus next essentials {l['protectedCash']}, heating total {b['spent']}")
    assert c.fiscal()['money']==opening
    print(f"{p['name']} worked {p['worked']} weeks, ate {p['meals']} meals and heated her home in {b['heatedWeeks']} weeks. No business needed. Money conserved at {opening}.")
    print('Continue at '+c.base+'/citizen; select Ellen, take control to adjust or pause the budget, or let her live autonomously.')
if __name__=='__main__': main()
