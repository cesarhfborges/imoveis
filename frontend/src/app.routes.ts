import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { SiteLayout } from './app/site/layout/site-layout';
import { AppLayout } from './app/layout/component/app.layout';
import { AuthService } from './app/core/services/auth.service';
import { adminGuard, contaGuard, corretorGuard, permissaoGuard } from './app/core/guards/perfil.guard';

/**
 * Três partes:
 *  - site público (sem login): busca e páginas dos imóveis;
 *  - /conta: área do cliente e do corretor (login em /conta/login);
 *  - /admin: gestão completa do sistema (login próprio em /admin/login).
 */
export const appRoutes: Routes = [
    {
        path: '',
        component: SiteLayout,
        children: [
            { path: '', loadComponent: () => import('./app/site/pages/home').then((m) => m.HomePage) },
            { path: 'venda', loadComponent: () => import('./app/site/pages/busca').then((m) => m.BuscaPage), data: { finalidade: 'VENDA' } },
            { path: 'aluguel', loadComponent: () => import('./app/site/pages/busca').then((m) => m.BuscaPage), data: { finalidade: 'ALUGUEL' } },
            { path: 'imovel-novo', loadComponent: () => import('./app/site/pages/busca').then((m) => m.BuscaPage), data: { finalidade: 'VENDA', lancamento: true } },
            { path: 'temporada', loadComponent: () => import('./app/site/pages/busca').then((m) => m.BuscaPage), data: { finalidade: 'TEMPORADA' } },
            { path: 'imoveis', loadComponent: () => import('./app/site/pages/busca').then((m) => m.BuscaPage) },
            { path: 'imovel/:id', loadComponent: () => import('./app/site/pages/detalhe').then((m) => m.DetalhePage) },
            { path: 'imovel/:id/:slug', loadComponent: () => import('./app/site/pages/detalhe').then((m) => m.DetalhePage) },
            { path: 'mapa', loadComponent: () => import('./app/site/pages/mapa').then((m) => m.MapaPage) },
            { path: 'imobiliarias', loadComponent: () => import('./app/site/pages/anunciantes').then((m) => m.AnunciantesPage) },
            { path: 'anunciante/:id', loadComponent: () => import('./app/site/pages/anunciante-perfil').then((m) => m.AnunciantePerfilPage) },
            { path: 'anunciante/:id/:slug', loadComponent: () => import('./app/site/pages/anunciante-perfil').then((m) => m.AnunciantePerfilPage) },
            { path: 'anunciar', loadComponent: () => import('./app/site/pages/anunciar').then((m) => m.AnunciarPage) },
            { path: 'documentos', loadComponent: () => import('./app/site/pages/documentos').then((m) => m.DocumentosPage) },
            { path: 'documentos/:slug', loadComponent: () => import('./app/site/pages/documento').then((m) => m.DocumentoPage) },
            { path: 'acesso-negado', loadComponent: () => import('./app/site/pages/acesso-negado').then((m) => m.AcessoNegadoPage) },
            { path: 'nao-encontrado', loadComponent: () => import('./app/site/pages/nao-encontrado').then((m) => m.NaoEncontradoPage) }
        ]
    },

    // ---------------------------------------------------------------- conta
    { path: 'conta/login', loadComponent: () => import('./app/conta/pages/login').then((m) => m.ContaLoginPage) },
    { path: 'conta/cadastro', loadComponent: () => import('./app/conta/pages/cadastro').then((m) => m.CadastroPage) },
    {
        path: 'conta',
        component: AppLayout,
        canActivate: [contaGuard],
        data: { area: 'conta' },
        children: [
            { path: '', loadComponent: () => import('./app/conta/pages/painel').then((m) => m.PainelContaPage) },
            { path: 'perfil', loadComponent: () => import('./app/conta/pages/perfil').then((m) => m.PerfilPage) },
            { path: 'favoritos', loadComponent: () => import('./app/conta/pages/favoritos').then((m) => m.FavoritosPage) },
            { path: 'comparar', loadComponent: () => import('./app/conta/pages/comparar').then((m) => m.CompararPage) },
            { path: 'vistos', loadComponent: () => import('./app/conta/pages/vistos').then((m) => m.VistosPage) },
            { path: 'visitas', loadComponent: () => import('./app/conta/pages/visitas').then((m) => m.VisitasPage) },
            { path: 'denuncias', loadComponent: () => import('./app/conta/pages/minhas-denuncias').then((m) => m.MinhasDenunciasPage) },
            { path: 'pendencias', canActivate: [corretorGuard], loadComponent: () => import('./app/shared/pages/pendencias-page').then((m) => m.PendenciasPage) },
            { path: 'pendencias/:imovelId', canActivate: [corretorGuard], loadComponent: () => import('./app/shared/pages/pendencias-imovel-page').then((m) => m.PendenciasImovelPage) },
            { path: 'api', canActivate: [corretorGuard], loadComponent: () => import('./app/shared/pages/api-tokens-page').then((m) => m.ApiTokensPage) },
            { path: 'anuncios', canActivate: [corretorGuard], loadComponent: () => import('./app/shared/pages/anuncios-lista-page').then((m) => m.AnunciosListaPage), data: { area: 'corretor' } },
            { path: 'anuncios/novo', canActivate: [corretorGuard], loadComponent: () => import('./app/shared/pages/anuncio-edicao-page').then((m) => m.AnuncioEdicaoPage), data: { area: 'corretor' } },
            { path: 'anuncios/:id', canActivate: [corretorGuard], loadComponent: () => import('./app/shared/pages/anuncio-edicao-page').then((m) => m.AnuncioEdicaoPage), data: { area: 'corretor' } },
            { path: 'anuncios/:id/relatorio', canActivate: [corretorGuard], loadComponent: () => import('./app/shared/pages/relatorio-anuncio-page').then((m) => m.RelatorioAnuncioPage), data: { area: 'corretor' } },
            { path: 'contatos', canActivate: [corretorGuard], loadComponent: () => import('./app/shared/pages/contatos-page').then((m) => m.ContatosPage), data: { area: 'corretor' } }
        ]
    },

    // ---------------------------------------------------------------- admin
    { path: 'admin/login', loadComponent: () => import('./app/admin/pages/login').then((m) => m.AdminLoginPage) },
    {
        path: 'admin',
        component: AppLayout,
        canActivate: [adminGuard],
        data: { area: 'admin' },
        children: [
            { path: '', loadComponent: () => import('./app/admin/pages/dashboard').then((m) => m.AdminDashboardPage) },
            { path: 'anuncios', canActivate: [permissaoGuard('ANUNCIOS_LIST')], loadComponent: () => import('./app/shared/pages/anuncios-lista-page').then((m) => m.AnunciosListaPage), data: { area: 'admin' } },
            { path: 'anuncios/novo', canActivate: [permissaoGuard('ANUNCIOS_CREATE')], loadComponent: () => import('./app/shared/pages/anuncio-edicao-page').then((m) => m.AnuncioEdicaoPage), data: { area: 'admin' } },
            { path: 'anuncios/:id', canActivate: [permissaoGuard('ANUNCIOS_LIST')], loadComponent: () => import('./app/shared/pages/anuncio-edicao-page').then((m) => m.AnuncioEdicaoPage), data: { area: 'admin' } },
            { path: 'anuncios/:id/relatorio', canActivate: [permissaoGuard('ANUNCIOS_REPORT')], loadComponent: () => import('./app/shared/pages/relatorio-anuncio-page').then((m) => m.RelatorioAnuncioPage), data: { area: 'admin' } },
            { path: 'contatos', canActivate: [permissaoGuard('CONTATOS_LIST')], loadComponent: () => import('./app/shared/pages/contatos-page').then((m) => m.ContatosPage), data: { area: 'admin' } },
            { path: 'denuncias', canActivate: [permissaoGuard('DENUNCIAS_LIST')], loadComponent: () => import('./app/admin/pages/denuncias').then((m) => m.AdminDenunciasPage) },
            { path: 'denuncias/:imovelId', canActivate: [permissaoGuard('DENUNCIAS_LIST')], loadComponent: () => import('./app/admin/pages/denuncias-imovel').then((m) => m.AdminDenunciasImovelPage) },
            { path: 'moderacao', canActivate: [permissaoGuard('MODERACAO_INDEX')], loadComponent: () => import('./app/admin/pages/moderacao-regras').then((m) => m.ModeracaoRegrasPage) },
            { path: 'calendario', canActivate: [permissaoGuard('CALENDARIO_INDEX')], loadComponent: () => import('./app/admin/pages/calendario').then((m) => m.CalendarioPage) },
            // uma tela por tipo de conta (mesmo componente; o tipo vem do data da rota)
            // a primeira lista de pessoas que o administrador pode ver
            {
                path: 'usuarios',
                pathMatch: 'full',
                redirectTo: () => {
                    const auth = inject(AuthService);

                    return auth.tem('CLIENTES_LIST') ? '/admin/usuarios/clientes' : auth.tem('ANUNCIANTES_LIST') ? '/admin/usuarios/anunciantes' : '/admin/usuarios/administradores';
                }
            },
            { path: 'usuarios/clientes', canActivate: [permissaoGuard('CLIENTES_LIST')], loadComponent: () => import('./app/admin/pages/usuarios').then((m) => m.UsuariosPage), data: { tipoConta: 'CLIENTE' } },
            { path: 'usuarios/anunciantes', canActivate: [permissaoGuard('ANUNCIANTES_LIST')], loadComponent: () => import('./app/admin/pages/usuarios').then((m) => m.UsuariosPage), data: { tipoConta: 'ANUNCIANTE' } },
            { path: 'usuarios/administradores', canActivate: [permissaoGuard('ADMINS_LIST')], loadComponent: () => import('./app/admin/pages/usuarios').then((m) => m.UsuariosPage), data: { tipoConta: 'ADMIN' } },
            // administrador: cadastro e edição em página própria (onde ficam as permissões)
            { path: 'usuarios/administradores/novo', canActivate: [permissaoGuard('ADMINS_CREATE')], loadComponent: () => import('./app/admin/pages/administrador-edicao').then((m) => m.AdministradorEdicaoPage) },
            { path: 'usuarios/administradores/:id', canActivate: [permissaoGuard('ADMINS_LIST')], loadComponent: () => import('./app/admin/pages/administrador-edicao').then((m) => m.AdministradorEdicaoPage) },
            { path: 'configuracoes', canActivate: [permissaoGuard('CONFIG_INDEX', 'DOCUMENTOS_LIST')], loadComponent: () => import('./app/admin/pages/configuracoes').then((m) => m.ConfiguracoesPage) },
            { path: 'avisos', canActivate: [permissaoGuard('AVISOS_LIST')], loadComponent: () => import('./app/admin/pages/avisos').then((m) => m.AvisosPage) },
            { path: 'financeiras', canActivate: [permissaoGuard('FINANCEIRAS_LIST')], loadComponent: () => import('./app/admin/pages/financeiras').then((m) => m.FinanceirasPage) },
            { path: 'documentos/novo', canActivate: [permissaoGuard('DOCUMENTOS_CREATE')], loadComponent: () => import('./app/admin/pages/documento-edicao').then((m) => m.DocumentoEdicaoPage) },
            { path: 'documentos/:id', canActivate: [permissaoGuard('DOCUMENTOS_LIST')], loadComponent: () => import('./app/admin/pages/documento-edicao').then((m) => m.DocumentoEdicaoPage) },
            { path: 'api', loadComponent: () => import('./app/shared/pages/api-tokens-page').then((m) => m.ApiTokensPage) },
            { path: 'perfil', loadComponent: () => import('./app/conta/pages/perfil').then((m) => m.PerfilPage) }
        ]
    },

    { path: '**', redirectTo: '/nao-encontrado' }
];
