CREATE TABLE `placas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`usuarioId` int NOT NULL,
	`texto` text NOT NULL,
	`fonte` varchar(40) NOT NULL DEFAULT 'Monoton',
	`cor` varchar(20) NOT NULL DEFAULT 'amarelo',
	`tamanho` varchar(20) NOT NULL DEFAULT 'medio',
	`fundo` varchar(20) NOT NULL DEFAULT 'preto',
	`filme` varchar(200),
	`sinopse` text,
	`poster` varchar(800),
	`criado` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `placas_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessoes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tokenHash` varchar(128) NOT NULL,
	`usuarioId` int NOT NULL,
	`expiraEm` timestamp NOT NULL,
	`criado` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessoes_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessoes_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `usuarios` (
	`id` int AUTO_INCREMENT NOT NULL,
	`usuario` varchar(64) NOT NULL,
	`nome` varchar(120),
	`senhaHash` varchar(255) NOT NULL,
	`tipo` enum('admin','cliente') NOT NULL DEFAULT 'cliente',
	`bloqueado` boolean NOT NULL DEFAULT false,
	`criado` timestamp NOT NULL DEFAULT (now()),
	`atualizado` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `usuarios_id` PRIMARY KEY(`id`),
	CONSTRAINT `usuarios_usuario_unique` UNIQUE(`usuario`)
);
