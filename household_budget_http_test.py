"""Play the ordinary worker using only public HTTP on separate authorities."""
import json, math, tempfile, urllib.request, uuid
from pathlib import Path
from federation_test import World, ok, reject, town, action

def get(c,path):
    with urllib.request.urlopen(c.base+path,timeout=5) as r: return json.load(r)

def person(c, ident): return next(p for p in c.state()['citizens'] if p['id']==ident)

def play(c, peer=None):
    """Fresh steam world. Returns a playable worker after five local weeks."""
    citizen='person-ash'
    def cmd(actor,kind,**fields): return ok(c.command(actor,kind,**fields))
    cmd('treasury','enable-circular')
    opening=c.fiscal()['money']
    for ident,goal in [(citizen,5),('person-mill',100)]:
        cmd('citizen','take-control',citizen=ident)
        cmd('citizen','rent-home',citizen=ident)
        cmd('citizen','choose-goal',citizen=ident,goal='security')
        fields=dict(citizen=ident,enabled=True,savingsGoal=goal,maxHeatPrice=3)
        command_id='budget-'+ident
        cmd('citizen','set-household-budget',command_id=command_id,**fields)
        saved=c.state();cmd('citizen','set-household-budget',command_id=command_id,**fields);assert c.state()==saved
        cmd('citizen','release',citizen=ident)
    assert get(c,'/gcp/capabilities')['local']['householdBudget']['profile']=='crossworld-household-budget/1'
    for week in range(1,6):
        cmd('clock','advance')
        p=person(c,citizen); b=p['householdBudget']; last=b['last']
        assert last['week']==week and p['workshop'] is None and not p['controlled']
        assert c.fiscal()['money']==opening
        print(f"Week {week}: {last['outcome']}; cash {p['cash']}; protected {last['protectedCash']}; heated weeks {b['heatedWeeks']}; total spent {b['spent']}")
        if week==2 and peer is not None:
            # A local household's planned heating protects one extra coal from new municipal exports.
            t=town(c.state(),'mill'); available=t['stock']['coal']-math.ceil(t['pop']/3)
            assert 1<=available<=12
            assert next(x for x in get(c,'/household/report')['towns'] if x['town']=='mill')['plannedHeatingCoal']==1
            fields=dict(id=str(uuid.uuid4()),peer=peer.id,give=dict(town='mill',good='coal',quantity=available),want=dict(town='port',good='tools',quantity=1))
            prior=c.state();reject(action(c,'offer',**fields));assert c.state()==prior
            # Pause the optional plan, allow the exact same offer, then cancel without affecting the worker.
            cmd('citizen','take-control',citizen='person-mill')
            cmd('citizen','set-household-budget',citizen='person-mill',enabled=False,savingsGoal=100,maxHeatPrice=3)
            offered=ok(action(c,'offer',**fields));ok(action(c,'cancel',transfer=offered['transfer']))
            cmd('citizen','release',citizen='person-mill')
            assert town(c.state(),'mill')['stock']['coal']==t['stock']['coal']
            print(f'Federation: export of {available} coal refused while one extra unit was planned for heating; permitted after voluntary pause; cancelled and refunded.')
    p=person(c,citizen); assert p['householdBudget']['heatedWeeks']==3 and p['householdBudget']['spent']==3 and p['worked']==5
    report=get(c,'/household/report');assert report['seq']==c.state()['seq'];assert next(x for x in report['citizens'] if x['citizen']==citizen)['budget']==p['householdBudget']
    return p

def run():
    with tempfile.TemporaryDirectory() as directory:
        a,b=World(Path(directory),'steam'),World(Path(directory),'electric');a.trust(b);b.trust(a)
        try:
            a.start();b.start();before=b.client.state()
            for url in ['/citizen','/citizen.js']:
                with urllib.request.urlopen(a.client.base+url) as r: assert b'budget-' in r.read()
            p=play(a.client,b);assert b.client.state()==before
            a.restart();assert person(a.client,p['id'])==p
            ok(a.client.command('citizen','take-control',citizen=p['id']))
            ok(a.client.command('citizen','set-household-budget',citizen=p['id'],enabled=False,savingsGoal=5,maxHeatPrice=3))
            ok(a.client.command('clock','advance'));assert person(a.client,p['id'])['householdBudget']['last']==p['householdBudget']['last']
            a.restart();assert b.client.state()==before
            print('PASS: five paid working weeks without business ownership, actual heat consumption, opt-in export reserve, HTTP discovery, exact retries, independent peer state, pause and restart.')
        finally: a.stop();b.stop()
if __name__=='__main__': run()
