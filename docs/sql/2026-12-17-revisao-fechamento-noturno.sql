-- PARA REVISÃO. A tabela guarda decisões sobre CI e Escala fechadas automaticamente.
-- A garagem e a data operacional vêm da folha de origem.
-- Compatível com SQL Server 2012. O conteúdo estruturado é validado na API.
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.revisao_fechamento_noturno', N'U') IS NOT NULL
        THROW 50001, N'A tabela revisao_fechamento_noturno já existe. Confira a estrutura.', 1;

    IF OBJECT_ID(N'dbo.folha_ci', N'U') IS NULL
       OR OBJECT_ID(N'dbo.escala_diaria', N'U') IS NULL
       OR OBJECT_ID(N'dbo.users', N'U') IS NULL
        THROW 50002, N'O banco selecionado não tem as tabelas de CI, Escala e usuários esperadas.', 1;

    CREATE TABLE dbo.revisao_fechamento_noturno (
        id INT IDENTITY(1,1) NOT NULL,
        operacao_id UNIQUEIDENTIFIER NOT NULL,
        folha_ci_id INT NULL,
        escala_diaria_id INT NULL,
        decisao NVARCHAR(12) NOT NULL,
        motivo NVARCHAR(1000) NULL,
        conteudo_corrigido NVARCHAR(MAX) NULL,
        usuario_id INT NOT NULL,
        registrado_em DATETIME2 NOT NULL
            CONSTRAINT DF_revisao_fechamento_noturno_registrado_em DEFAULT SYSUTCDATETIME(),

        CONSTRAINT PK_revisao_fechamento_noturno PRIMARY KEY (id),
        CONSTRAINT UQ_revisao_fechamento_noturno_operacao UNIQUE (operacao_id),
        CONSTRAINT FK_revisao_fechamento_noturno_ci FOREIGN KEY (folha_ci_id)
            REFERENCES dbo.folha_ci(id),
        CONSTRAINT FK_revisao_fechamento_noturno_escala FOREIGN KEY (escala_diaria_id)
            REFERENCES dbo.escala_diaria(id),
        CONSTRAINT FK_revisao_fechamento_noturno_usuario FOREIGN KEY (usuario_id)
            REFERENCES dbo.users(id),
        CONSTRAINT CK_revisao_fechamento_noturno_origem CHECK (
            (folha_ci_id IS NOT NULL AND escala_diaria_id IS NULL)
            OR (folha_ci_id IS NULL AND escala_diaria_id IS NOT NULL)
        ),
        CONSTRAINT CK_revisao_fechamento_noturno_decisao CHECK (
            (decisao = N'MANTER' AND conteudo_corrigido IS NULL)
            OR (decisao = N'REGULARIZAR'
                AND motivo IS NOT NULL AND LEN(LTRIM(RTRIM(motivo))) > 0
                AND conteudo_corrigido IS NOT NULL AND LEN(LTRIM(RTRIM(conteudo_corrigido))) > 0)
        )
    );

    CREATE INDEX IX_revisao_fechamento_noturno_ci
        ON dbo.revisao_fechamento_noturno(folha_ci_id, id);

    CREATE INDEX IX_revisao_fechamento_noturno_escala
        ON dbo.revisao_fechamento_noturno(escala_diaria_id, id);

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
