# v0.36.0 source import

This baseline comes from the recovered Crossworld v0.36.0 release ZIP, SHA-256
`3e8f343f87e1b6be4e9c5561eb5559baa3859f013372650bbe6d921ac1dc03e7`.
The Node and Python engines, clients, GCP specifications, regression tests and
their synthetic save fixtures are imported from that archive without editing
their contents. The software is MIT licensed; GCP specifications and protocol
documentation are CC BY 4.0, as set out in the repository README.

The original ZIP is retained separately. Historical runner artifacts under
`verification/` are not carried into the public source tree. The executable
schema-21 compatibility check in that directory and the recovered consolidated
test summary are included. Some historical mechanics notes still refer to the
archived raw evidence. No v0.37 development or new CI is included in this import.

See [TESTS.md](TESTS.md) for the test commands. These are non-browser checks.
