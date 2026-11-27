# Contribuir com o NAVI Governance

1. Abra uma issue para mudanças que alterem comportamento, acesso ou política. Registre o resultado esperado e como validá-lo.
2. Crie uma branch a partir de `main`. Use nomes como `feat/validacao-de-politicas` ou `fix/gate-ci`.
3. Faça commits pequenos, com mensagens que identifiquem a mudança. Quando fizer sentido, use prefixos como `feat:`, `fix:` ou `docs:`.
4. Rode `npm ci` e `npm run verify` com Node 24. Abra um PR explicando o impacto e registrando o resultado das verificações.
5. Resolva as conversas de revisão e confira o CI da revisão atual antes do merge. Mudanças de permissões, publicação ou produção exigem aprovação explícita do responsável.

## Trabalho com agentes de IA

O agente pode preparar mudanças e executar verificações dentro do escopo autorizado. O responsável pelo PR revisa o diff e confirma que a evidência corresponde ao commit proposto. Documente comandos, resultados e limitações relevantes no PR. Use dados fictícios em exemplos e mantenha credenciais e informações privadas fora do código, dos prompts e dos logs.

## Publicação e recuperação

Registre o commit de origem e os testes da versão. Obtenha aprovação antes de publicar artefatos ou promover uma mudança para produção. Em caso de regressão após merge, abra um PR de reversão com a evidência da falha e a validação da correção.
