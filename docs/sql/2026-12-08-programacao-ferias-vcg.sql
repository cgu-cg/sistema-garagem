-- VCG Seg-Sex matutino, fotos da folha de ferias. Executar primeiro em previa.
-- A previa mostra toda a transcricao. Revise a grade antes de habilitar @Aplicar.
-- SUBST., reservas, CI e rabicho ficaram de fora.
-- Viagens manuscritas incluidas com horario em branco: 309/02, 215/05 e 601/02.
-- SUSP removidas: 309/079 3/5, 303 2, 411/412 88/8 e 326 1.
-- 411/085/418 precisa de tabela confirmada. Especiais sem viagem completa nao foram incluuidos.
-- Prefixos com sufixo R impresso foram cadastrados apenas com o numero.
-- Correcoes legiveis de carro: 85 tabela 8 = 4250 e 85 tabela 4 = 4204.
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @Aplicar bit = 0;
DECLARE @IdEscala int = 8;
DECLARE @RevisaoEsperada int = 1;
DECLARE @Inicio nvarchar(10) = N'2026-12-09';
DECLARE @Fim nvarchar(10) = N'2027-01-31';
DECLARE @NomeSoltura nvarchar(150) = N'Soltura VCG Seg-Sex Férias Escolar - Matutino';

IF DB_NAME() <> N'garagem'
    THROW 50000, 'Selecione o banco garagem no servidor autorizado.', 1;

DECLARE @Viagens TABLE (
    ordem int NOT NULL PRIMARY KEY,
    linha varchar(30) NOT NULL,
    tabela varchar(30) NOT NULL,
    saida varchar(5) NOT NULL,
    chegada varchar(5) NOT NULL,
    carro varchar(10) NOT NULL,
    tipo varchar(10) NOT NULL,
    UNIQUE (linha, tabela)
);

INSERT @Viagens (ordem, linha, tabela, saida, chegada, carro, tipo)
VALUES
    (1, '302/051', '1/1', '03:50', '', '3257', 'REGULAR'),
    (2, '308', '2', '03:55', '', '3204', 'REGULAR'),
    (3, '302/076', '2/1', '03:55', '08:00', '3098', 'REGULAR'),
    (4, '302/076', '88/2', '03:55', '08:20', '3022', 'REGULAR'),
    (5, '217', '1', '04:00', '', '4260', 'REGULAR'),
    (6, '413', '3', '04:00', '', '4197', 'REGULAR'),
    (7, '210', '2', '04:00', '08:40', '2411', 'REGULAR'),
    (8, '323', '1', '04:00', '', '4215', 'REGULAR'),
    (9, '317', '1', '04:00', '08:20', '3138', 'REGULAR'),
    (10, '321', '1', '04:00', '08:30', '3148', 'REGULAR'),
    (11, '215', '1', '04:05', '07:50', '2410', 'REGULAR'),
    (12, '211', '1', '04:05', '', '4254', 'REGULAR'),
    (13, '315', '1', '04:05', '', '4015', 'REGULAR'),
    (14, '412/050', '9/1', '04:10', '', '4229', 'REGULAR'),
    (15, '237', '1', '04:10', '', '3222', 'REGULAR'),
    (16, '474', '1', '04:10', '', '2715', 'REGULAR'),
    (17, '204', '1', '04:10', '', '4266', 'REGULAR'),
    (18, '307', '1', '04:10', '', '3134', 'REGULAR'),
    (19, '212', '1', '04:10', '08:02', '3003', 'REGULAR'),
    (20, '413', '2', '04:15', '', '4198', 'REGULAR'),
    (21, '214', '1', '04:15', '', '4278', 'REGULAR'),
    (22, '414/085', '88/5', '04:15', '', '4242', 'REGULAR'),
    (23, '205', '1', '04:15', '', '3273', 'REGULAR'),
    (24, '229', '1', '04:15', '', '4272', 'REGULAR'),
    (25, '236', '2', '04:15', '08:34', '4231', 'REGULAR'),
    (26, '235', '1', '04:15', '', '2352', 'REGULAR'),
    (27, '408', '1', '04:20', '', '3210', 'REGULAR'),
    (28, '421', '1', '04:20', '', '4193', 'REGULAR'),
    (29, '306', '1', '04:20', '', '3279', 'REGULAR'),
    (30, '308', '1', '04:20', '', '4211', 'REGULAR'),
    (31, '302/081', '88/4', '04:20', '', '4218', 'REGULAR'),
    (32, '203', '1', '04:20', '', '2711', 'REGULAR'),
    (33, '301', '1', '04:20', '', '3254', 'REGULAR'),
    (34, '213', '1', '04:20', '', '2713', 'REGULAR'),
    (35, '304', '1', '04:20', '', '3252', 'REGULAR'),
    (36, '210', '1', '04:20', '', '4274', 'REGULAR'),
    (37, '207', '1', '04:20', '', '3283', 'REGULAR'),
    (38, '321', '8', '04:20', '08:45', '3106', 'REGULAR'),
    (39, '325', '1', '04:20', '08:30', '4180', 'REGULAR'),
    (40, '401', '1', '04:22', '', '4261', 'REGULAR'),
    (41, '209', '1', '04:23', '', '3263', 'REGULAR'),
    (42, '217', '2', '04:23', '07:53', '4182', 'REGULAR'),
    (43, '414', '1', '04:25', '', '3137', 'REGULAR'),
    (44, '73', '3', '04:25', '', '4206', 'REGULAR'),
    (45, '302/081', '88/6', '04:25', '08:34', '3147', 'REGULAR'),
    (46, '303', '1', '04:26', '', '3224', 'REGULAR'),
    (47, '321/302', '11/1', '04:28', '', '3953', 'REGULAR'),
    (48, '409', '1', '04:30', '', '4225', 'REGULAR'),
    (49, '70', '1', '04:30', '', '4246', 'REGULAR'),
    (50, '412/411', '1/1', '04:30', '', '4221', 'REGULAR'),
    (51, '405', '1', '04:30', '', '4257', 'REGULAR'),
    (52, '85', '6', '04:30', '', '4277', 'REGULAR'),
    (53, '421', '2', '04:30', '', '4192', 'REGULAR'),
    (54, '228', '1', '04:30', '', '2710', 'REGULAR'),
    (55, '220', '1', '04:30', '08:20', '2801', 'REGULAR'),
    (56, '403', '1', '04:30', '07:45', '4227', 'REGULAR'),
    (57, '73', '2', '04:30', '07:42', '2425', 'REGULAR'),
    (58, '306', '2', '04:30', '', '3228', 'REGULAR'),
    (59, '246/215', '2/5', '04:30', '08:04', '4188', 'REGULAR'),
    (60, '206', '1', '04:30', '', '4268', 'REGULAR'),
    (61, '215', '2', '04:30', '08:22', '2326', 'REGULAR'),
    (62, '227', '1', '04:30', '09:35', '2700', 'REGULAR'),
    (63, '309/051', '88/3', '04:30', '', '4224', 'REGULAR'),
    (64, '214', '2', '04:30', '08:40', '2623', 'REGULAR'),
    (65, '317', '3', '04:30', '08:45', '3139', 'REGULAR'),
    (66, '411/073/424', '88/7/1', '04:30', '', '2613', 'REGULAR'),
    (67, '201', '1', '04:30', '', '3216', 'REGULAR'),
    (68, '071/071', '88/2', '04:34', '08:53', '4247', 'REGULAR'),
    (69, '307', '2', '04:35', '08:45', '3035', 'REGULAR'),
    (70, '208', '1', '04:35', '', '3950', 'REGULAR'),
    (71, '211', '2', '04:35', '', '2627', 'REGULAR'),
    (72, '223', '1', '04:35', '09:30', '2420', 'REGULAR'),
    (73, '226', '1', '04:35', '', '4220', 'REGULAR'),
    (74, '81', '8', '04:35', '09:00', '2421', 'REGULAR'),
    (75, '213', '2', '04:35', '07:47', '3902', 'REGULAR'),
    (76, '308/054', '4/2', '04:35', '', '3217', 'REGULAR'),
    (77, '73', '1', '04:37', '', '4212', 'REGULAR'),
    (78, '406', '1', '04:40', '', '4267', 'REGULAR'),
    (79, '407', '1', '04:40', '', '3900', 'REGULAR'),
    (80, '402', '1', '04:40', '', '4262', 'REGULAR'),
    (81, '237/526', '3/1', '04:40', '09:10', '4191', 'REGULAR'),
    (82, '414', '3', '04:40', '07:42', '4018', 'REGULAR'),
    (83, '305', '1', '04:40', '', '3951', 'REGULAR'),
    (84, '304', '2', '04:40', '09:15', '3028', 'REGULAR'),
    (85, '79', '3', '04:43', '', '2514', 'REGULAR'),
    (86, '71', '1', '04:45', '09:12', '3202', 'REGULAR'),
    (87, '301', '2', '04:45', '', '3250', 'REGULAR'),
    (88, '209', '2', '04:45', '', '3952', 'REGULAR'),
    (89, '81', '1', '04:45', '', '4214', 'REGULAR'),
    (90, '212', '2', '04:45', '08:31', '2423', 'REGULAR'),
    (91, '313/054', '88/3', '04:45', '09:23', '4208', 'REGULAR'),
    (92, '321/302', '06-02', '04:47', '', '3958', 'REGULAR'),
    (93, '416', '1', '04:48', '09:30', '4258', 'REGULAR'),
    (94, '302/076', '4/4', '04:48', '08:50', '4243', 'REGULAR'),
    (95, '421/071', '88/4', '04:50', '', '3261', 'REGULAR'),
    (96, '401', '2', '04:50', '', '4264', 'REGULAR'),
    (97, '413', '4', '04:50', '08:12', '4196', 'REGULAR'),
    (98, '72', '1', '04:50', '', '4270', 'REGULAR'),
    (99, '229', '2', '04:50', '09:20', '4263', 'REGULAR'),
    (100, '223', '2', '04:50', '', '4210', 'REGULAR'),
    (101, '205', '2', '04:50', '', '3271', 'REGULAR'),
    (102, '408', '2', '04:50', '07:34', '3226', 'REGULAR'),
    (103, '412/414/412', '2/88/2', '04:50', '08:35', '4189', 'REGULAR'),
    (104, '73', '8', '04:52', '08:27', '3255', 'REGULAR'),
    (105, '413', '1', '04:55', '08:28', '4194', 'REGULAR'),
    (106, '70', '9', '04:55', '', '4241', 'REGULAR'),
    (107, '230', '1', '04:55', '08:35', '2327', 'REGULAR'),
    (108, '81', '11', '04:55', '', '3277', 'REGULAR'),
    (109, '54', '1', '04:55', '', '3219', 'REGULAR'),
    (110, '406', '2', '04:55', '07:28', '3026', 'REGULAR'),
    (111, '85', '1', '04:57', '', '4236', 'REGULAR'),
    (112, '409', '2', '05:00', '', '4235', 'REGULAR'),
    (113, '53', '4', '05:00', '', '4279', 'REGULAR'),
    (114, '601', '001A', '05:00', '07:15', '2355', 'REGULAR'),
    (115, '215/60', '03-01', '05:00', '08:50', '2426', 'REGULAR'),
    (116, '81', '7', '05:00', '', '4240', 'REGULAR'),
    (117, '407', '2', '05:00', '08:29', '4181', 'REGULAR'),
    (118, '321/302', '4/3', '05:00', '', '3105', 'REGULAR'),
    (119, '212', '4', '05:00', '07:42', '2319', 'REGULAR'),
    (120, '317', '2', '05:00', '07:35', '3008', 'REGULAR'),
    (121, '414', '4', '05:00', '08:30', '2325', 'REGULAR'),
    (122, '321', '3', '05:02', '07:12', '3136', 'REGULAR'),
    (123, '222', '1', '05:03', '', '4230', 'REGULAR'),
    (124, '235', '2', '05:03', '08:07', '4226', 'REGULAR'),
    (125, '86', '1', '05:05', '', '4275', 'REGULAR'),
    (126, '246', '1', '05:05', '', '3057', 'REGULAR'),
    (127, '422', '1', '05:05', '07:20', '3253', 'REGULAR'),
    (128, '412', '3', '05:05', '08:47', '4186', 'REGULAR'),
    (129, '414/242', '2/1', '05:05', '', '4271', 'REGULAR'),
    (130, '225', '1', '05:05', '', '4228', 'REGULAR'),
    (131, '212', '3', '05:05', '08:56', '2319', 'REGULAR'),
    (132, '81', '3', '05:05', '', '3205', 'REGULAR'),
    (133, '234', '1/2', '05:05', '08:25', '4207', 'REGULAR'),
    (134, '72', '5', '05:08', '08:48', '4219', 'REGULAR'),
    (135, '70', '6', '05:10', '', '4202', 'REGULAR'),
    (136, '50', '2', '05:10', '10:00', '3901', 'REGULAR'),
    (137, '81', '2', '05:10', '', '2705', 'REGULAR'),
    (138, '203', '2', '05:10', '08:30', '4216', 'REGULAR'),
    (139, '205', '3', '05:10', '08:40', '3903', 'REGULAR'),
    (140, '71', '3', '05:12', '', '4251', 'REGULAR'),
    (141, '80', '9', '05:13', '', '4244', 'REGULAR'),
    (142, '401', '3', '05:13', '08:27', '4184', 'REGULAR'),
    (143, '302/080', '88/7', '05:15', '', '3209', 'REGULAR'),
    (144, '73', '4', '05:15', '', '4205', 'REGULAR'),
    (145, '81', '10', '05:15', '', '2706', 'REGULAR'),
    (146, '51', '2', '05:15', '', '4209', 'REGULAR'),
    (147, '206', '2', '05:15', '08:20', '4265', 'REGULAR'),
    (148, '81', '5', '05:15', '09:45', '3021', 'REGULAR'),
    (149, '85', '3', '05:15', '08:28', '4213', 'REGULAR'),
    (150, '080/222', '88/2', '05:20', '', '4222', 'REGULAR'),
    (151, '418/414', '1/2', '05:20', '', '4238', 'REGULAR'),
    (152, '412', '4', '05:20', '09:02', '3034', 'REGULAR'),
    (153, '237', '2', '05:20', '08:15', '3014', 'REGULAR'),
    (154, '301', '4', '05:20', '07:50', '3208', 'REGULAR'),
    (155, '321', '5', '05:20', '08:05', '3108', 'REGULAR'),
    (156, '403', '2', '05:20', '', '4259', 'REGULAR'),
    (157, '474', '2', '05:22', '08:30', '3904', 'REGULAR'),
    (158, '416', '2', '05:23', '', '4256', 'REGULAR'),
    (159, '86', '2', '05:25', '', '3269', 'REGULAR'),
    (160, '224', '1', '05:25', '', '2625', 'REGULAR'),
    (161, '322', '1', '05:25', '07:54', '4249', 'REGULAR'),
    (162, '411/073', '88/6', '05:25', '07:56', '2413', 'REGULAR'),
    (163, '431/412', '1/7', '05:25', '08:05', '4016', 'REGULAR'),
    (164, '412/086', '88/3', '05:25', '08:41', '4252', 'REGULAR'),
    (165, '73', '9', '05:27', '', '4239', 'REGULAR'),
    (166, '414', '6', '05:28', '08:28', '3099', 'REGULAR'),
    (167, '308/054', '88/4', '05:30', '08:21', '4178', 'REGULAR'),
    (168, '85', '8', '05:32', '', '4250', 'REGULAR'),
    (169, '412/086', '88/4', '05:35', '', '4253', 'REGULAR'),
    (170, '225', '2', '05:35', '', '4183', 'REGULAR'),
    (171, '412', '5', '05:35', '09:17', '3132', 'REGULAR'),
    (172, '414/242', '7/2', '05:36', '09:00', '4185', 'REGULAR'),
    (173, '410', '1', '05:40', '06:55', '4187', 'REGULAR'),
    (174, '85', '4', '05:50', '', '4204', 'REGULAR'),
    (175, '412/411', '6/6', '05:50', '', '4269', 'REGULAR'),
    (176, '70', '8', '', '', '3013', 'REGULAR'),
    (177, '70', '5', '', '', '3004', 'REGULAR'),
    (178, '309', '02', '', '', '4183', 'REGULAR'),
    (179, '215', '05', '', '', '3220', 'REGULAR'),
    (180, '601', '02', '', '', '3103', 'REGULAR'),
    (181, '316', '1', '04:30', '', '3109', 'VCM'),
    (182, '312', '2', '04:30', '', '3096', 'VCM');

-- Os literais transcritos usam somente estes caracteres. Isso permite montar
-- JSON sem funções que dependam da compatibilidade do banco.
IF EXISTS (
    SELECT 1 FROM @Viagens
    WHERE (linha + tabela + saida + chegada + carro + tipo)
        COLLATE Latin1_General_BIN2 LIKE '%[^0-9A-Z/:-]%'
)
    THROW 50001, 'A transcricao contem caracteres fora do formato esperado.', 1;

DECLARE @Escala nvarchar(max), @Soltura nvarchar(max);

SELECT @Escala = N'{"version":1,"itens":[' +
    STUFF((
        SELECT N',{"id":"ferias-vcg-20261209-' + CONVERT(nvarchar(10), ordem) +
            N'","ordem":' + CONVERT(nvarchar(10), ordem) +
            N',"linha":"' + linha + N'","tabela":"' + tabela +
            N'","saidaGaragem":"' + saida + N'","chegadaGaragem":"' + chegada +
            N'","carroProgramado":"' + carro + N'","tipo":"' + tipo + N'","status":"PENDENTE"}'
        FROM @Viagens ORDER BY ordem FOR XML PATH(''), TYPE
    ).value('.', 'nvarchar(max)'), 1, 1, N'') + N']}';

SELECT @Soltura = N'{"version":1,"origemCarros":"ESCALA","itens":[' +
    STUFF((
        SELECT N',{"id":"ferias-vcg-20261209-' + CONVERT(nvarchar(10), ordem) +
            N'","ordem":' + CONVERT(nvarchar(10), ordem) +
            N',"linha":"' + linha + N'","tabela":"' + tabela +
            N'","saidaGaragem":"' + saida + N'","chegadaGaragem":"' + chegada +
            N'","carroProgramado":"","tipo":"' + tipo + N'","status":"PENDENTE"}'
        FROM @Viagens ORDER BY ordem FOR XML PATH(''), TYPE
    ).value('.', 'nvarchar(max)'), 1, 1, N'') + N']}';

SELECT COUNT(*) AS viagens, @Aplicar AS aplicar FROM @Viagens;
SELECT ordem, linha, tabela, saida, chegada, carro, tipo FROM @Viagens ORDER BY ordem;
SELECT carro, COUNT(*) AS viagens_com_o_prefixo FROM @Viagens
GROUP BY carro HAVING COUNT(*) > 1 ORDER BY carro;

IF @Aplicar = 0 RETURN;

BEGIN TRANSACTION;

IF EXISTS (
    SELECT 1 FROM dbo.escala_diaria WITH (UPDLOCK, HOLDLOCK)
    WHERE garagem = N'VCG' AND escala_tipo = N'SEG_SEX' AND turno = N'MATUTINO'
      AND data_operacao BETWEEN @Inicio AND @Fim
) OR EXISTS (
    SELECT 1 FROM dbo.soltura_folha WITH (UPDLOCK, HOLDLOCK)
    WHERE garagem = N'VCG' AND escala_tipo = N'SEG_SEX' AND turno = N'MATUTINO'
      AND data_operacao BETWEEN @Inicio AND @Fim
) OR EXISTS (
    SELECT 1 FROM dbo.solturas WITH (UPDLOCK, HOLDLOCK)
    WHERE garagem = N'VCG' AND escala_tipo = N'SEG_SEX' AND turno = N'MATUTINO'
      AND data_operacao BETWEEN @Inicio AND @Fim
)
    THROW 50002, 'Ja existe operacao no intervalo. Nenhuma programacao foi alterada.', 1;

DECLARE @Responsavel int;
SELECT @Responsavel = responsavel_id
FROM dbo.trafego_programacao WITH (UPDLOCK, HOLDLOCK)
WHERE id = @IdEscala AND revisao = @RevisaoEsperada AND tipo = N'ESCALA'
  AND garagem = N'VCG' AND escala_tipo = N'SEG_SEX' AND turno = N'MATUTINO'
  AND data_operacao = @Inicio AND data_operacao_final = @Fim;

IF @Responsavel IS NULL
    THROW 50003, 'Escala de origem nao localizada na revisao esperada.', 1;

IF EXISTS (
    SELECT 1 FROM dbo.trafego_programacao WITH (UPDLOCK, HOLDLOCK)
    WHERE tipo = N'SOLTURA' AND garagem = N'VCG' AND escala_tipo = N'SEG_SEX'
      AND turno = N'MATUTINO' AND data_operacao <= @Fim AND data_operacao_final >= @Inicio
      AND data_operacao <> data_operacao_final
)
    THROW 50004, 'Ja existe um periodo de Soltura sobreposto.', 1;

UPDATE dbo.trafego_programacao
SET conteudo = @Escala, revisao = revisao + 1, updated_at = SYSUTCDATETIME()
WHERE id = @IdEscala;

INSERT dbo.trafego_programacao (
    tipo, nome, garagem, escala_tipo, turno, data_operacao, data_operacao_final,
    revisao, conteudo, responsavel_id
)
VALUES (
    N'SOLTURA', @NomeSoltura, N'VCG', N'SEG_SEX', N'MATUTINO', @Inicio, @Fim,
    1, @Soltura, @Responsavel
);

DECLARE @IdSoltura int = CONVERT(int, SCOPE_IDENTITY());
COMMIT TRANSACTION;

SELECT id, tipo, nome, revisao, data_operacao, data_operacao_final
FROM dbo.trafego_programacao WHERE id IN (@IdEscala, @IdSoltura) ORDER BY tipo;
