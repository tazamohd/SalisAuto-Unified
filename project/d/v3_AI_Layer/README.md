# v3_AI_Layer — Index

The AI Layer pack documents how SALIS AUTO uses artificial intelligence and how that use is governed. `03_AI_Layer` is the architecture and policy half: the model portfolio (OpenAI GPT-4o / GPT-4o-mini / Whisper plus custom ML models), the catalogue of production AI features with their accuracy benchmarks, and the governance framework that aligns the platform with SDAIA AI ethics principles and PDPL. `AI_Layer` is the practical companion for the people who run it day to day: prompt repository and model promotion mechanics, the embeddings and RAG (retrieval-augmented generation) stack behind the staff assistant, and the evaluation and cost-control practices. Read the architecture half to understand the shape; read the companion when you are changing a prompt, retraining a model, or explaining a cost line.

| Folder / File | What it covers |
|---|---|
| `03_AI_Layer/README.md` | Index of the architecture and governance documents |
| `03_AI_Layer/01_ai_layer_architecture.md` | Model portfolio, request flow, AI Hub, MLOps maturity, ownership, integration points |
| `03_AI_Layer/02_ai_features_catalogue.md` | The production AI features one by one: purpose, path, inputs, accuracy, fallback |
| `03_AI_Layer/03_ai_governance_and_safety.md` | Principles, SDAIA seven principles and 11 reports, PDPL stance, human oversight, injection defence, risk register |
| `AI_Layer/README.md` | Index of the practical companion documents |
| `AI_Layer/01_prompt_and_model_operations.md` | Prompt repository, versioning, testing harness, retraining cadence, promotion and rollback |
| `AI_Layer/02_rag_and_embeddings.md` | Embedding models, vector stores, chunking, hybrid retrieval, citation discipline |
| `AI_Layer/03_ai_evaluation_and_cost_management.md` | Eval sets and gates, drift detection, observability metrics, cost envelope and reduction levers |

See also: `../v1_Foundations` (domain model), `../v2_Developer_Pack` (API access to AI endpoints), `../09_Security_Compliance_and_Governance`, `../12_Innovation_AI_and_Future_Trends`.
