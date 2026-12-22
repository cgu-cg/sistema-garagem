-- Proposta para revisão no SQL Server 2012+ (compatibilidade 110 ou superior).
-- Conferir ambiente, responsável e corte antes da publicação conjunta.
-- Por padrão não grava. Não executar durante a operação ou fechamento automático.
SET XACT_ABORT ON;
DECLARE @responsavel int = NULL, @confirmar bit = 0,
        @inicio nvarchar(10) = N'2026-12-23', @fim nvarchar(10) = N'2027-01-31',
        @agora datetime2 = SYSUTCDATETIME();
IF @confirmar=1 AND (@responsavel IS NULL OR @responsavel < 1) THROW 51000, 'Informe o responsável autorizado.', 1;
IF @inicio <= CONVERT(char(10), DATEADD(hour,-4,@agora),23) OR @inicio > @fim
    THROW 51001, 'Revisar corte futuro e período de férias.', 1;

BEGIN TRY
    BEGIN TRANSACTION;
    IF EXISTS (SELECT 1 FROM dbo.escala_diaria WITH (UPDLOCK,HOLDLOCK)
               WHERE garagem='VCG' AND data_operacao >= @inicio)
       OR EXISTS (SELECT 1 FROM dbo.soltura_folha WITH (UPDLOCK,HOLDLOCK)
                  WHERE garagem='VCG' AND turno <> 'VESPERTINO' AND data_operacao >= @inicio)
       OR EXISTS (SELECT 1 FROM dbo.solturas WITH (UPDLOCK,HOLDLOCK)
                  WHERE garagem='VCG' AND turno <> 'VESPERTINO' AND data_operacao >= @inicio)
        THROW 51002, 'Operação já iniciada. Revisar corte.', 1;

    DECLARE @semana nvarchar(max), @domingo nvarchar(max), @ferias nvarchar(max), @id int;
    SELECT @semana=conteudo FROM dbo.trafego_modelo WITH (UPDLOCK,HOLDLOCK)
    WHERE tipo='ESCALA' AND garagem='VCG' AND escala_tipo='SEG_SEX' AND turno='MATUTINO' AND revisao=3;
    SELECT @domingo=conteudo FROM dbo.trafego_modelo WITH (UPDLOCK,HOLDLOCK)
    WHERE tipo='ESCALA' AND garagem='VCG' AND escala_tipo='DOM_FER' AND turno='PADRAO' AND revisao=1;
    SELECT @ferias=conteudo,@id=id FROM dbo.trafego_programacao WITH (UPDLOCK,HOLDLOCK)
    WHERE tipo='ESCALA' AND garagem='VCG' AND escala_tipo='SEG_SEX' AND turno='MATUTINO'
      AND data_operacao='2026-12-15' AND data_operacao_final=@fim AND revisao=1;
    IF @semana IS NULL OR @domingo IS NULL OR @ferias IS NULL
       OR DATALENGTH(@semana) <> 93776
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),1,8000))) <> 0x1AAC83F3187C8E044AAA47808FE9BB50C87F75665EA716F846BE81A7DAF2E8D7
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),8001,8000))) <> 0x5C9E8DEA47B3C641D120A00C161B281B3CC08B80BB5A3121D0776CCB2998AF16
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),16001,8000))) <> 0xD0E1F2D8AF6E025B2D77C2C39B101B18B6904ECAD25FA7879BCD6F8A4B1CC739
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),24001,8000))) <> 0x6C81AD7ED51BD78FE2FCC343B16956A0B0A98DF384C8441B9D111C4188826445
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),32001,8000))) <> 0x8D0B9646FC123E408224BDCC9E9A94AE122819E660698FE535E7B3A2A3676F96
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),40001,8000))) <> 0xFD3D3962E3209A2B23FE8F8B4366BCE7A7E66A5C9C5C5C647C957BB4DABA9853
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),48001,8000))) <> 0x0C18993DB5A2A95234CF4A88E14D1EFB657388A4E791690B88FD850899B7D33E
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),56001,8000))) <> 0xCC53F63382F8BC42C32496BF9408498F3E536FC4B30ACAC26A7278BDD220DC3F
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),64001,8000))) <> 0xD4047903321764EA5138AB5B801BE04C3463836D57E000F744966E75AC50CCFD
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),72001,8000))) <> 0x2FC800B5DE80646858E7B4E1A845E57EEC49585BE1F243070655F5DD9C28A6B4
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),80001,8000))) <> 0xD89BBCA816E38EF79F6DE4EFE3B30DD68BADB64894517BF5BF996D0033881877
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),88001,8000))) <> 0xED008891336CF596D5BA18B21DABCB8118B9477322262F9627132828B771B99E
       OR DATALENGTH(@domingo) <> 22718
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@domingo),1,8000))) <> 0x9FFF971A41A1476BD5FE8FE9606EB44412CFB282A585236AEB47597D472CFF83
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@domingo),8001,8000))) <> 0x1EE34575B6D35EC40F4AA63AEB8E90D11A6AB3DA3B2079D13B9C3E09E4D52837
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@domingo),16001,8000))) <> 0xA83F94DF53F66EDA82BFA7B5D38CE82AA1850119A1BBE207BF29395CEA6B8C64
       OR DATALENGTH(@ferias) <> 65870
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),1,8000))) <> 0x426F4CF4D59EBD2A79117F1277F4045711AE740CB14F0283CA8A728991B20DC1
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),8001,8000))) <> 0x6F81BB92A727A807F6DFA0111F600F5E257BCFEABBC7E9174AAAEC788D30B0F8
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),16001,8000))) <> 0xD380A72364C758CBD03359B4D8A66776DCF7DB162531803DD0D709E32A3AEF67
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),24001,8000))) <> 0x6038D3FCE2F904062C99D0E2544FA4C7DF73690191C5424E9FB9FEA2CF40FA60
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),32001,8000))) <> 0x481068ABF4DC23BC9C5EB5F5025BB3AB97BF9AB1E14CB679FE86AE5F59D815CB
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),40001,8000))) <> 0xA1CF537C900C8B5ADEC881DB407E94D7934BEB0190A1F99B85A5713168C7E1A1
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),48001,8000))) <> 0xD45C42E0F15AB5724194C81999F5330EF7D4D7A7D8373BD181D03F0420B3311A
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),56001,8000))) <> 0x9345B5EB7A6F4B25F8C0483CD070764E0665B6FB924254B54097879889755BA1
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),64001,8000))) <> 0x419828DB82FF15BC8772F7D3963CD90AE89C153DB7D234E2B5E51189E9E833D8
        THROW 51003, 'Grade ou revisão diferente da conferida em 21/12.', 1;
    IF EXISTS (SELECT 1 FROM dbo.trafego_programacao WITH (UPDLOCK,HOLDLOCK)
               WHERE tipo='ESCALA' AND garagem='VCG' AND escala_tipo='SEG_SEX' AND turno='MATUTINO'
                 AND id<>@id AND data_operacao<=@fim AND data_operacao_final>=@inicio)
        THROW 51004, 'Outra programação no intervalo. Revisar.', 1;

    -- Posições UTF-16 da revisão conferida, aplicadas do fim para o início.
    -- Os testes em blocos de até 8000 bytes protegem o conteúdo antes e depois.
    SET @semana=STUFF(@semana,1549,5,N'04:25'); -- 323/1
    SET @domingo=STUFF(@domingo,11186,172,N''); -- Retirar 222/1
    SET @ferias=STUFF(@ferias,32434,3,N'177');
    SET @ferias=STUFF(@ferias,32261,3,N'176');
    SET @ferias=STUFF(@ferias,32088,3,N'175');
    SET @ferias=STUFF(@ferias,31915,3,N'174');
    SET @ferias=STUFF(@ferias,31742,3,N'173');
    SET @ferias=STUFF(@ferias,31571,3,N'172');
    SET @ferias=STUFF(@ferias,31400,3,N'171');
    SET @ferias=STUFF(@ferias,31217,3,N'170');
    SET @ferias=STUFF(@ferias,31041,3,N'169');
    SET @ferias=STUFF(@ferias,30859,3,N'168');
    SET @ferias=STUFF(@ferias,30671,3,N'167');
    SET @ferias=STUFF(@ferias,30448,182,N''); -- Retirar 412/5
    SET @ferias=STUFF(@ferias,30312,3,N'166');
    SET @ferias=STUFF(@ferias,30128,3,N'165');
    SET @ferias=STUFF(@ferias,29952,3,N'164');
    SET @ferias=STUFF(@ferias,29763,3,N'163');
    SET @ferias=STUFF(@ferias,29581,3,N'162');
    SET @ferias=STUFF(@ferias,29405,3,N'161');
    SET @ferias=STUFF(@ferias,29216,3,N'160');
    SET @ferias=STUFF(@ferias,29028,3,N'159');
    SET @ferias=STUFF(@ferias,28839,3,N'158');
    SET @ferias=STUFF(@ferias,28657,3,N'157');
    SET @ferias=STUFF(@ferias,28480,3,N'156');
    SET @ferias=STUFF(@ferias,28304,3,N'155');
    SET @ferias=STUFF(@ferias,28127,3,N'154');
    SET @ferias=STUFF(@ferias,27945,3,N'153');
    SET @ferias=STUFF(@ferias,27768,3,N'152');
    SET @ferias=STUFF(@ferias,27586,3,N'151');
    SET @ferias=STUFF(@ferias,27363,182,N''); -- Retirar 301/4
    SET @ferias=STUFF(@ferias,27222,3,N'150');
    SET @ferias=STUFF(@ferias,27040,3,N'149');
    SET @ferias=STUFF(@ferias,26857,3,N'148');
    SET @ferias=STUFF(@ferias,26673,3,N'147');
    SET @ferias=STUFF(@ferias,26492,3,N'146');
    SET @ferias=STUFF(@ferias,26311,3,N'145');
    SET @ferias=STUFF(@ferias,26129,3,N'144');
    SET @ferias=STUFF(@ferias,25953,3,N'143');
    SET @ferias=STUFF(@ferias,25776,3,N'142');
    SET @ferias=STUFF(@ferias,25600,3,N'141');
    SET @ferias=STUFF(@ferias,25416,3,N'140');
    SET @ferias=STUFF(@ferias,25234,3,N'139');
    SET @ferias=STUFF(@ferias,25058,3,N'138');
    SET @ferias=STUFF(@ferias,24882,3,N'137');
    SET @ferias=STUFF(@ferias,24700,3,N'136');
    SET @ferias=STUFF(@ferias,24477,182,N''); -- Retirar 203/2
    SET @ferias=STUFF(@ferias,24342,3,N'135');
    SET @ferias=STUFF(@ferias,24161,3,N'134');
    SET @ferias=STUFF(@ferias,23985,3,N'133');
    SET @ferias=STUFF(@ferias,23804,3,N'132');
    SET @ferias=STUFF(@ferias,23620,3,N'131');
    SET @ferias=STUFF(@ferias,23444,3,N'130');
    SET @ferias=STUFF(@ferias,23262,3,N'129');
    SET @ferias=STUFF(@ferias,23085,3,N'128');
    SET @ferias=STUFF(@ferias,22902,3,N'127');
    SET @ferias=STUFF(@ferias,22720,3,N'126');
    SET @ferias=STUFF(@ferias,22538,3,N'125');
    SET @ferias=STUFF(@ferias,22361,3,N'124');
    SET @ferias=STUFF(@ferias,22185,3,N'123');
    SET @ferias=STUFF(@ferias,21962,182,N''); -- Retirar 235/2
    SET @ferias=STUFF(@ferias,21826,3,N'122');
    SET @ferias=STUFF(@ferias,21644,3,N'121');
    SET @ferias=STUFF(@ferias,21462,3,N'120');
    SET @ferias=STUFF(@ferias,21280,3,N'119');
    SET @ferias=STUFF(@ferias,21098,3,N'118');
    SET @ferias=STUFF(@ferias,20915,3,N'117');
    SET @ferias=STUFF(@ferias,20733,3,N'116');
    SET @ferias=STUFF(@ferias,20557,3,N'115');
    SET @ferias=STUFF(@ferias,20368,3,N'114');
    SET @ferias=STUFF(@ferias,20183,3,N'113');
    SET @ferias=STUFF(@ferias,20007,3,N'112');
    SET @ferias=STUFF(@ferias,19830,3,N'111');
    SET @ferias=STUFF(@ferias,19654,3,N'110');
    SET @ferias=STUFF(@ferias,19472,3,N'109');
    SET @ferias=STUFF(@ferias,19296,3,N'108');
    SET @ferias=STUFF(@ferias,19119,3,N'107');
    SET @ferias=STUFF(@ferias,18937,3,N'106');
    SET @ferias=STUFF(@ferias,18761,3,N'105');
    SET @ferias=STUFF(@ferias,18579,3,N'104');
    SET @ferias=STUFF(@ferias,18357,181,N''); -- Retirar 73/8
    IF @semana IS NULL OR @domingo IS NULL OR @ferias IS NULL
       OR DATALENGTH(@semana) <> 93776
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),1,8000))) <> 0x45EF2F546D113CB69B308CB821A1F59E2DC5D54362F8055B67041CF77DFD1451
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),8001,8000))) <> 0x5C9E8DEA47B3C641D120A00C161B281B3CC08B80BB5A3121D0776CCB2998AF16
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),16001,8000))) <> 0xD0E1F2D8AF6E025B2D77C2C39B101B18B6904ECAD25FA7879BCD6F8A4B1CC739
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),24001,8000))) <> 0x6C81AD7ED51BD78FE2FCC343B16956A0B0A98DF384C8441B9D111C4188826445
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),32001,8000))) <> 0x8D0B9646FC123E408224BDCC9E9A94AE122819E660698FE535E7B3A2A3676F96
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),40001,8000))) <> 0xFD3D3962E3209A2B23FE8F8B4366BCE7A7E66A5C9C5C5C647C957BB4DABA9853
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),48001,8000))) <> 0x0C18993DB5A2A95234CF4A88E14D1EFB657388A4E791690B88FD850899B7D33E
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),56001,8000))) <> 0xCC53F63382F8BC42C32496BF9408498F3E536FC4B30ACAC26A7278BDD220DC3F
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),64001,8000))) <> 0xD4047903321764EA5138AB5B801BE04C3463836D57E000F744966E75AC50CCFD
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),72001,8000))) <> 0x2FC800B5DE80646858E7B4E1A845E57EEC49585BE1F243070655F5DD9C28A6B4
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),80001,8000))) <> 0xD89BBCA816E38EF79F6DE4EFE3B30DD68BADB64894517BF5BF996D0033881877
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@semana),88001,8000))) <> 0xED008891336CF596D5BA18B21DABCB8118B9477322262F9627132828B771B99E
       OR DATALENGTH(@domingo) <> 22374
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@domingo),1,8000))) <> 0x9FFF971A41A1476BD5FE8FE9606EB44412CFB282A585236AEB47597D472CFF83
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@domingo),8001,8000))) <> 0x1EE34575B6D35EC40F4AA63AEB8E90D11A6AB3DA3B2079D13B9C3E09E4D52837
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@domingo),16001,8000))) <> 0xE84C6F847619E964007B5E8A1CB3B9292668860689E9CB3A1CB4690AC7ADE2A2
       OR DATALENGTH(@ferias) <> 64052
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),1,8000))) <> 0x426F4CF4D59EBD2A79117F1277F4045711AE740CB14F0283CA8A728991B20DC1
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),8001,8000))) <> 0x6F81BB92A727A807F6DFA0111F600F5E257BCFEABBC7E9174AAAEC788D30B0F8
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),16001,8000))) <> 0xD380A72364C758CBD03359B4D8A66776DCF7DB162531803DD0D709E32A3AEF67
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),24001,8000))) <> 0x6038D3FCE2F904062C99D0E2544FA4C7DF73690191C5424E9FB9FEA2CF40FA60
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),32001,8000))) <> 0x7B0399A3F4325237D1D328172924FD84299AFCBD211AE0E5729AA7B96E098E5F
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),40001,8000))) <> 0x884D73846946DD16DB3701B4CB676921A103D0C81B00D50AE94BBE6936E5BB82
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),48001,8000))) <> 0x8D4C3DD5E9C1B8EB0A41AFE1667640E134F44D8D45C44ED69CD1E9D8F0C05C72
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),56001,8000))) <> 0xF7AD5A1F4E57A3F4146524DB839B9351E3DC46BEAC7A178FF9C90A253A4B4C94
       OR HASHBYTES('SHA2_256',CONVERT(varbinary(8000),SUBSTRING(CONVERT(varbinary(max),@ferias),64001,8000))) <> 0x240824F2B8EE28D46F5EEF2D1A97CDC758D076948AB917BF661021A51369439D
        THROW 51006, 'Resultado diferente das grades verificadas.', 1;
    SELECT @inicio AS corte, 202 AS viagens_recorrente, 52 AS viagens_domingo,
           179 AS viagens_ferias, @confirmar AS confirmar;
    SELECT @inicio AS corte, @semana AS recorrente, @domingo AS domingo, @ferias AS ferias;
    IF ISNULL(@confirmar,0)=0 BEGIN ROLLBACK TRANSACTION; RETURN; END;

    DECLARE @alterados TABLE (id int PRIMARY KEY);
    UPDATE m SET conteudo=CASE WHEN escala_tipo='SEG_SEX' THEN @semana ELSE @domingo END,
        revisao=revisao+1, updated_at=@agora, responsavel_id=@responsavel
    OUTPUT inserted.id INTO @alterados(id)
    FROM dbo.trafego_modelo m
    WHERE tipo='ESCALA' AND garagem='VCG' AND ((escala_tipo='SEG_SEX' AND turno='MATUTINO')
       OR (escala_tipo='DOM_FER' AND turno='PADRAO'))
      AND EXISTS (SELECT 1 FROM dbo.trafego_modelo_versao v WHERE v.modelo_id=m.id AND v.revisao=m.revisao);
    IF @@ROWCOUNT<>2 THROW 51007, 'Revisar histórico dos modelos.', 1;
    INSERT dbo.trafego_modelo_versao(modelo_id,revisao,vigente_desde,nome,conteudo,responsavel_id,created_at)
    SELECT m.id,m.revisao,@inicio,m.nome,m.conteudo,@responsavel,@agora
    FROM dbo.trafego_modelo m JOIN @alterados a ON a.id=m.id;
    UPDATE dbo.trafego_programacao SET data_operacao_final=CONVERT(char(10),DATEADD(day,-1,CONVERT(date,@inicio)),23),
        revisao=revisao+1, updated_at=@agora, responsavel_id=@responsavel WHERE id=@id;
    INSERT dbo.trafego_programacao(tipo,nome,garagem,escala_tipo,turno,data_operacao,data_operacao_final,
        revisao,conteudo,responsavel_id,created_at,updated_at)
    SELECT tipo,nome,garagem,escala_tipo,turno,@inicio,@fim,1,@ferias,@responsavel,@agora,@agora
    FROM dbo.trafego_programacao WHERE id=@id;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
