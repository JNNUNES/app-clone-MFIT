// Erro com mensagem que o usuário pode ler.
export class ErroApp extends Error {}
// Não chegou ao banco, mas pode chegar numa próxima tentativa.
export class ErroConexao extends ErroApp { constructor(m = 'Sem conexão com o servidor. Confira a internet e tente de novo.') { super(m) } }
// Outra aba ou aparelho gravou antes.
export class ErroConflito extends ErroApp {}
