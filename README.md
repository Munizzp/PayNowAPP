# 💳 PayNow - Sistema de Pagamentos Cloud-Native (PoC)

> **Nota:** Este é um projeto acadêmico e de prova de conceito (PoC). Nenhum dado financeiro ou pessoal real é processado. O objetivo central desta aplicação é servir como objeto de estudo prático na integração de serviços em nuvem (AWS), conteinerização e desenvolvimento de ponta a ponta.

## 📖 Sobre o Projeto

O **PayNow** é um protótipo funcional de uma carteira digital e sistema de pagamentos. Ele simula as operações diárias de uma instituição financeira moderna, permitindo a visualização de saldo em tempo real, simulação de transferências Pix, geração e pagamento de boletos, além do gerenciamento de cartões de crédito.

O projeto foi construído para validar duas frentes principais:
1. **Infraestrutura e Nuvem:** Provisionamento de um ambiente AWS capaz de hospedar a aplicação de forma conteinerizada, garantindo a comunicação segura e rápida com um banco de dados NoSQL.
2. **Experiência do Usuário (UI/UX):** Desenvolvimento de uma interface front-end criativa, fluida e dinâmica, implementando recursos como Dark/Light mode nativo e validações de dados em tempo real no lado do cliente.

## 🏗️ Arquitetura AWS e Fluxo de Dados

A infraestrutura foi desenhada focando em simplicidade operacional e isolamento de recursos.

![Arquitetura AWS da Aplicação](arquitetura.jpeg)

* **AWS CloudFormation:** Utilizado para definir e provisionar a infraestrutura como código (IaC), garantindo que o ambiente seja replicável.
* **Amazon VPC:** Isola o ambiente de rede, fornecendo uma camada primária de segurança no nível de tráfego.
* **Amazon EC2 (Ubuntu Server):** Atua como o host principal da aplicação. O backend em Node.js e os arquivos estáticos do frontend são empacotados e executados dentro de um container **Docker** nesta instância.
* **Amazon DynamoDB:** Banco de dados NoSQL serverless responsável por armazenar as informações vitais da aplicação na tabela `PayNow-DB` (saldos, perfis e logs transacionais).
* **Amazon CloudWatch Logs:** Recebe a centralização dos logs da instância, permitindo observabilidade contínua.

## 🛠️ Tecnologias Utilizadas

### Backend & Infraestrutura
* **Node.js (v18) & Express:** Construção da API RESTful leve para servir o frontend e comunicar com o banco de dados.
* **AWS SDK v2:** Módulo de integração direta do backend com os serviços AWS.
* **Docker:** Padronização do ambiente de execução com a imagem `node:18-alpine`.
* **AWS Cloud:** EC2, DynamoDB, VPC, CloudFormation, CloudWatch.

### Frontend Moderno e Dinâmico
* **HTML5, CSS3 & JavaScript (Vanilla):** Todo o visual dinâmico, animações, sistema de abas e responsividade foram construídos sem dependência de frameworks pesados.
* **Validações Complexas:** Implementação de algoritmos matemáticos no lado do cliente, como o **Algoritmo de Luhn** para validar números de cartão de crédito e o **Módulo 10** para verificar a autenticidade de linhas digitáveis de boletos bancários.

## 🚀 Como Executar o Projeto Localmente / Deploy

### Pré-requisitos
* AWS CLI configurado.
* Tabela criada no DynamoDB (`PayNow-DB`) na região `us-east-1`, com `PK` e `SK` configurados como chaves.
* Docker instalado (para execução local ou na EC2).

### Passos para Deploy na EC2
1. Faça o clone do repositório para a sua instância EC2.
2. Acesse a pasta raiz do projeto.
3. Construa a imagem Docker:
   ```bash
   docker build -t paynow-app .
