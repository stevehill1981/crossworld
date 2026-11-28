"""Read-only capability inspector, independent of any simulation implementation."""
import argparse
import json
import urllib.request


def discover(base):
    with urllib.request.urlopen(base.rstrip('/') + '/gcp/capabilities', timeout=5) as response:
        manifest = json.load(response)
    if manifest.get('profile') != 'gcp-capabilities/1':
        raise ValueError('unsupported discovery profile')
    return manifest


def main():
    parser = argparse.ArgumentParser(description='Inspect explicitly selected GCP worlds; does not connect or authorize them.')
    parser.add_argument('bases', nargs='+', help='World server base URLs')
    args = parser.parse_args()
    failed = False
    for base in args.bases:
        try:
            m = discover(base)
            print(f"{base}: {m['implementation']} ({m['local']['profile']})")
            for w in m['worlds']:
                print('  ' + w['id'] + ': ' + ', '.join(t['id'] for t in w['settlements']))
            for role in m['local']['roles']:
                print(f"  {role['id']}: {', '.join(role['commands'])}")
            print('  Federation: ' + (m['federation']['profile'] if m['federation'] else 'disabled'))
        except (OSError, ValueError, KeyError, TypeError) as e:
            print(f'{base}: unavailable or invalid manifest ({e})'); failed = True
    return int(failed)


if __name__ == '__main__':
    raise SystemExit(main())
