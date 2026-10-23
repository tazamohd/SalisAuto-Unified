# Coding-style preferences

- Follows existing integration patterns rather than inventing new ones: external adapters use the `unconfigured | mock | live` shape. Confidence: 0.8
- Fail-closed external integrations: an unconfigured adapter refuses (503) rather than returning success for a message/action that never happened. Confidence: 0.8
- No secrets as default literals in config; every credential key is documented in `.env.example` with an empty value, and a missing key reports the integration as unconfigured. Confidence: 0.7
