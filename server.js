const express = require('express');
const AWS = require('aws-sdk');
const path = require('path');

const app = express();
app.use(express.json());

// Serve os arquivos do frontend
app.use(express.static(path.join(__dirname, 'public')));

// Configura o DynamoDB
AWS.config.update({ region: 'us-east-1' }); // Altere para a região do seu banco, se necessário
const dynamo = new AWS.DynamoDB.DocumentClient();
const NOME_TABELA = 'PayNow-DB';

// ==============================================================================
// 1. Rota para buscar o saldo em tempo real
// ==============================================================================
app.get('/api/usuarios/:id', async (req, res) => {
  const id = req.params.id;
  
  const parametrosBusca = {
    TableName: NOME_TABELA,
    Key: {
      PK: id,
      SK: 'PERFIL'
    }
  };

  try {
    const dados = await dynamo.get(parametrosBusca).promise();
    
    if (dados.Item && dados.Item.saldo !== undefined) {
      // Se o perfil do usuário já existe no banco, devolve o saldo real
      res.json({ saldo: dados.Item.saldo });
    } else {
      // Se não existe (banco recém-criado), planta um saldo inicial para testes
      const saldoInicial = id === 'u1' ? 4820.75 : 2137.40;
      
      await dynamo.put({
        TableName: NOME_TABELA,
        Item: {
          PK: id,
          SK: 'PERFIL',
          saldo: saldoInicial
        }
      }).promise();
      
      res.json({ saldo: saldoInicial });
    }
  } catch (erro) {
    console.error("Erro ao buscar usuário:", erro);
    res.status(500).json({ erro: 'Erro ao buscar saldo.' });
  }
});

// ==============================================================================
// 2. Rota para salvar a transação e alterar o saldo
// ==============================================================================
app.post('/api/transacoes', async (req, res) => {
  const tx = req.body;

  // Parâmetros para salvar a linha do histórico no banco
  const parametrosTx = {
    TableName: NOME_TABELA,
    Item: {
      PK: tx.user,
      SK: tx.data,
      id: tx.id,
      type: tx.type,
      metodo: tx.metodo,
      titulo: tx.titulo,
      desc: tx.desc,
      valor: tx.valor,
      parcelas: tx.parcelas || 1
    }
  };

  // Define a matemática: 'in' = valor positivo | 'out' = valor negativo
  const valorMoeda = tx.type === 'in' ? tx.valor : -tx.valor;

  // Parâmetros para somar ou subtrair o valor do item 'PERFIL' do usuário
  const parametrosSaldo = {
    TableName: NOME_TABELA,
    Key: {
      PK: tx.user,
      SK: 'PERFIL'
    },
    // O comando ADD no DynamoDB lida com a matemática atômica com perfeição
    UpdateExpression: 'ADD saldo :v',
    ExpressionAttributeValues: {
      ':v': valorMoeda
    }
  };

  try {
    // Roda a inserção do histórico e a atualização do saldo ao mesmo tempo
    await dynamo.put(parametrosTx).promise();
    await dynamo.update(parametrosSaldo).promise();
    
    res.status(200).json({ mensagem: 'Transação salva e saldo atualizado com sucesso!' });
  } catch (erro) {
    console.error("Erro no DynamoDB:", erro);
    res.status(500).json({ erro: 'Erro ao processar transação no banco.' });
  }
});

// O container vai rodar na porta 80 internamente
app.listen(80, () => {
  console.log('Servidor rodando e conectado à AWS de forma segura.');
});
