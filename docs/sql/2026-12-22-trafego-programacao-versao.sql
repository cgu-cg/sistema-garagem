-- SQL Server 2012+. Para revisão antes da publicação da API.
-- Sem alteração de cadastros existentes. A primeira edição preserva a grade anterior.
SET XACT_ABORT ON;
IF @@TRANCOUNT <> 0 THROW 51200, 'Use uma sessão sem transação aberta.', 1;
IF OBJECT_ID('dbo.trafego_programacao_versao','U') IS NOT NULL
    THROW 51201, 'Tabela já existente. Conferir estrutura.', 1;
BEGIN TRANSACTION;
CREATE TABLE dbo.trafego_programacao_versao (
  id int IDENTITY(1,1) NOT NULL PRIMARY KEY,
  programacao_id int NOT NULL REFERENCES dbo.trafego_programacao(id),
  revisao int NOT NULL CHECK (revisao >= 1),
  vigente_desde nvarchar(10) NOT NULL CHECK (TRY_CONVERT(date,vigente_desde,23) IS NOT NULL),
  nome nvarchar(150) NOT NULL,
  motivo nvarchar(500) NULL,
  conteudo nvarchar(max) NOT NULL,
  responsavel_id int NOT NULL,
  created_at datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT UQ_trafego_programacao_versao_revisao UNIQUE (programacao_id,revisao)
);
CREATE INDEX IX_trafego_programacao_versao_vigencia
  ON dbo.trafego_programacao_versao(programacao_id,vigente_desde,revisao);
COMMIT TRANSACTION;
