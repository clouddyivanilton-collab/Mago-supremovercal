CREATE TABLE `artesStreaming` (
	`id` int AUTO_INCREMENT NOT NULL,
	`titulo` varchar(160) NOT NULL,
	`subtitulo` varchar(240) NOT NULL,
	`tema` varchar(32) NOT NULL DEFAULT 'roxo',
	`ativo` boolean NOT NULL DEFAULT true,
	`criado` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `artesStreaming_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `usuarios` ADD `logoData` mediumtext;--> statement-breakpoint
ALTER TABLE `usuarios` ADD `logoAtiva` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `usuarios` ADD `logoPosicao` varchar(32) DEFAULT 'inferior-direita' NOT NULL;--> statement-breakpoint
ALTER TABLE `usuarios` ADD `logoTamanho` int DEFAULT 18 NOT NULL;
--> statement-breakpoint
INSERT INTO `artesStreaming` (`titulo`, `subtitulo`, `tema`) VALUES
  ('SUA TV COMPLETA EM UM SÓ LUGAR', 'Entretenimento para todos os momentos', 'roxo'),
  ('FUTEBOL AO VIVO TODOS OS DIAS', 'A emoção do jogo na sua tela', 'verde'),
  ('FILMES E SÉRIES SEM TRAVAR', 'Qualidade para maratonar', 'azul'),
  ('PROMOÇÃO DO MÊS', 'Condição especial por tempo limitado', 'amarelo'),
  ('SUA FAMÍLIA MERECE O MELHOR', 'Diversão para compartilhar', 'rosa'),
  ('ASSISTA DE QUALQUER LUGAR', 'Na TV, no celular ou no computador', 'laranja');
