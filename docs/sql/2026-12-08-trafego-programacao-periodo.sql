-- Para revisão. Executar somente no banco autorizado, antes do deploy.
SET XACT_ABORT ON;

DECLARE @Aplicar bit = 1;
DECLARE @BancoAprovado sysname = N'garagem';

IF @Aplicar <> 1 OR @BancoAprovado = N'' OR DB_NAME() <> @BancoAprovado
    THROW 50000, 'Informe o banco autorizado e habilite a aplicacao.', 1;

BEGIN TRANSACTION;

IF OBJECT_ID(N'dbo.trafego_programacao', N'U') IS NULL
    OR COL_LENGTH(N'dbo.trafego_programacao', N'data_operacao_final') IS NOT NULL
    OR OBJECT_ID(N'dbo.UQ_trafego_programacao_contexto', N'UQ') IS NULL
    THROW 50001, 'A estrutura atual diverge da esperada. Revise antes de aplicar.', 1;

ALTER TABLE dbo.trafego_programacao ADD data_operacao_final nvarchar(10) NULL;

-- Compila a etapa seguinte depois que a coluna existe.
EXEC sys.sp_executesql N'
    UPDATE dbo.trafego_programacao SET data_operacao_final = data_operacao;
    ALTER TABLE dbo.trafego_programacao ALTER COLUMN data_operacao_final nvarchar(10) NOT NULL;
    ALTER TABLE dbo.trafego_programacao DROP CONSTRAINT UQ_trafego_programacao_contexto;
    ALTER TABLE dbo.trafego_programacao ADD CONSTRAINT UQ_trafego_programacao_contexto
        UNIQUE (tipo, garagem, escala_tipo, turno, data_operacao, data_operacao_final);
    ALTER TABLE dbo.trafego_programacao WITH CHECK ADD CONSTRAINT CK_trafego_programacao_periodo
        CHECK (data_operacao_final >= data_operacao);
';

COMMIT TRANSACTION;
