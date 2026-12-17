# Security and privacy

Threat model: private lease-related information must not be sent to a service or included in the repository. v0.1 has no backend and no persistence inside the app. It uses text DOM APIs rather than rendering user-supplied HTML; imports are schema checked, bounded and replace the workspace only after validation. Static CSP restricts scripts, connections and external resources. No encryption at rest is provided for exported JSON/PDF; browser extensions, compromised devices and hosting infrastructure are outside the prototype's protection.

Do not upload actual tenant data to GitHub or public issue reports. Report security issues through a private channel to the maintainer, without personal information. Before any hosted multi-user release, require authentication, authorization, encrypted transport, storage design, retention/deletion controls, and a threat-model review.

Self-reported records are mutable and not independently authenticated.
