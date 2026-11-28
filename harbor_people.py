"""Haven resident allocation and deterministic cooperative planning (local game only)."""
from itertools import product

JOBS = ('fish', 'salvage', 'forge')
NAMES = ('Mara', 'Ivo', 'Nell', 'Kit')


def counts(people):
    return {job: sum(p['job'] == job for p in people) for job in JOBS}


def upgrade(s):
    """Add individual records without inventing historical personal outcomes."""
    if 'people' in s:
        return False
    jobs = [job for job in JOBS for _ in range(s['allocation'][job])]
    s['people'] = [dict(id=f'crew-{i+1}', name=NAMES[i], job=job, controlled=False,
                        meals=0, missed=0, hunger=0, weeks=0, produced=0)
                   for i, job in enumerate(jobs)]
    s['planning'] = 'manual'
    s['individualHistory'] = dict(sinceWeek=s['week'], priorMeals=s['fed'], priorMissed=s['shortages'])
    return True


def allocate(s, target):
    """Respect fixed player jobs; retain assignments where possible."""
    free = [p for p in s['people'] if not p['controlled']]
    remaining = {j: target[j] - sum(p['controlled'] and p['job'] == j for p in s['people']) for j in JOBS}
    if min(remaining.values()) < 0:
        raise ValueError('allocation conflicts with a controlled resident')
    unassigned = []
    for p in free:
        if remaining[p['job']] > 0:
            remaining[p['job']] -= 1
        else:
            unassigned.append(p)
    for p, job in zip(unassigned, [j for j in JOBS for _ in range(remaining[j])], strict=True):
        p['job'] = job
    s['allocation'] = counts(s['people'])


def forecast(s, a, storm):
    catch = a['fish'] * (1 if storm and not s['breakwater'] else 3)
    coal = s['stock']['coal'] + a['salvage']
    batches = min(a['forge'], coal // 2)
    return catch, batches


def plan(s, storm):
    """Enumerate at most 3^4 assignments. Protect meals, then buffer stocks."""
    fixed = counts([p for p in s['people'] if p['controlled']])
    free = sum(not p['controlled'] for p in s['people'])
    def candidates():
        for jobs in product(JOBS, repeat=free):
            yield {j: fixed[j] + jobs.count(j) for j in JOBS}
    def score(a):
        catch, batches = forecast(s, a, storm)
        food = s['stock']['food'] + catch - s['crew']
        coal = s['stock']['coal'] + a['salvage'] - 2*batches
        tools = s['stock']['tools'] + 3*batches
        # Lexicographic deficits, then minimize needless surplus and assignment churn.
        return (max(0,-food), max(0,8-food), max(0,2-coal), max(0,12-tools),
                max(0,food-8)+max(0,coal-2)+max(0,tools-12),
                sum(abs(a[j]-s['allocation'][j]) for j in JOBS))
    allocate(s, min(candidates(), key=score))


def record_week(s, catch, batches, meals):
    """Attribute precisely the existing aggregate production and consumption."""
    people = s['people']
    offset = (s['week']-1) % len(people)
    rotated = people[offset:] + people[:offset]
    fish = [p for p in rotated if p['job']=='fish']
    per_fish = catch // len(fish) if fish else 0
    producers = {p['id']: per_fish for p in fish}
    producers.update({p['id']: 1 for p in rotated if p['job']=='salvage'})
    producers.update({p['id']: 3 for p in [q for q in rotated if q['job']=='forge'][:batches]})
    # Hunger priority, with rotation for equal hunger; no player priority.
    fed = {p['id'] for p in sorted(rotated, key=lambda p: -p['hunger'])[:meals]}
    for p in people:
        p['weeks'] += 1
        p['produced'] += producers.get(p['id'], 0)
        if p['id'] in fed:
            p['meals'] += 1; p['hunger'] = max(0, p['hunger']-1)
        else:
            p['missed'] += 1; p['hunger'] += 1
    return {p['id']: dict(job=p['job'], produced=producers.get(p['id'],0), ate=p['id'] in fed) for p in people}
