# NAVI Core — piloto privado

Perfil: typescript-backend. Manifesto: .navi/project.toml.

A validação nativa do projeto (npm run verify) permanece como fonte de verdade.
O workflow NAVI pilot é complementar, com token somente leitura e sem secrets
herdados, checkout do Core público fixado por SHA e exportação pública desativada.

Core revision: e9fa2e4c825615ddc6f0a24b65d7139ec38fc477 (candidate v0.1.0).

O código e os resultados deste repositório continuam privados. Não há publicação,
merge automático, alteração de rulesets ou acesso de escrita entre repositórios.
A execução de código do projeto em CI não é um sandbox de segurança.

Critérios de homologação: CI original e gate NAVI aprovados no mesmo SHA;
CI multiplataforma do Core aprovada; revisão dos riscos pendentes da Fase 0
antes de adoção em produção. Não tornar o gate obrigatório antes da validação.

Rollback: reverter o commit de integração (remove os três arquivos do piloto).


Validated release candidate: NAVI Core v0.2.0rc1 (signed wheel and Linux/Windows install). Complementary verification only; existing CI, branch governance and production approval remain unchanged. Rollback: revert this integration commit.
