"""Independent standard-library GCP client. No simulation code or browser required."""
import json
import urllib.error
import urllib.request
import uuid


class GCP:
    def __init__(self, base='http://127.0.0.1:8080'):
        self.base = base.rstrip('/')

    def state(self):
        with urllib.request.urlopen(self.base + '/state', timeout=5) as response:
            return json.load(response)

    def economy(self):
        with urllib.request.urlopen(self.base + '/economy', timeout=5) as response:
            return json.load(response)

    def fiscal(self):
        with urllib.request.urlopen(self.base + '/fiscal', timeout=5) as response:
            return json.load(response)

    def labour(self):
        with urllib.request.urlopen(self.base + '/labour/report', timeout=5) as response:
            return json.load(response)

    def employment(self):
        with urllib.request.urlopen(self.base + '/employment/report', timeout=5) as response:
            return json.load(response)

    def business(self):
        with urllib.request.urlopen(self.base + '/business/report', timeout=5) as response:
            return json.load(response)

    def shipments(self):
        with urllib.request.urlopen(self.base + "/shipments/report", timeout=5) as response:
            return json.load(response)

    def freight(self):
        with urllib.request.urlopen(self.base + "/freight/report", timeout=5) as response:
            return json.load(response)

    def market(self):
        with urllib.request.urlopen(self.base + '/market/report', timeout=5) as response:
            return json.load(response)

    def command(self, actor, kind, *, command_id=None, **fields):
        payload = dict(fields, actor=actor, type=kind, id=command_id or str(uuid.uuid4()))
        request = urllib.request.Request(self.base + '/command',
                                         data=json.dumps(payload).encode(),
                                         headers={'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(request, timeout=5) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code == 400:
                return json.load(error)
            raise


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description='Read a Crossworld citizen snapshot over GCP.')
    parser.add_argument('--base', default='http://127.0.0.1:8080')
    args = parser.parse_args()
    state = GCP(args.base).state()
    for person in state['citizens']:
        print(f"{person['name']}: {person['town']}, savings {person['cash']}, hunger {person['hunger']}")


# Independent federation transport: this client relays opaque signed envelopes.
def federation_status(client):
    with urllib.request.urlopen(client.base + '/federation/status', timeout=5) as response:
        return json.load(response)


def federation_action(client, action, **fields):
    request = urllib.request.Request(client.base + '/federation/action',
        data=json.dumps(dict(fields, action=action)).encode(),
        headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(request, timeout=5) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        if error.code == 400:
            return json.load(error)
        raise
