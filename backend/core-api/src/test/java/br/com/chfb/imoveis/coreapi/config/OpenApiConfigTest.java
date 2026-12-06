package br.com.chfb.imoveis.coreapi.config;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;

import org.junit.jupiter.api.Test;

/** Organização da documentação da API: grupos por recurso e texto das permissões. */
class OpenApiConfigTest {

    @Test
    void grupoPeloRecursoIndependenteDoPerfil() {
        assertEquals(OpenApiConfig.IMOVEIS, OpenApiConfig.grupo("/api/v1/imoveis"));
        assertEquals(OpenApiConfig.IMOVEIS, OpenApiConfig.grupo("/api/v1/imoveis/{id}/similares"));
        assertEquals(OpenApiConfig.ATENDIMENTO, OpenApiConfig.grupo("/api/v1/imoveis/{id}/contato"));
        assertEquals(OpenApiConfig.ATENDIMENTO, OpenApiConfig.grupo("/api/v1/imoveis/{id}/telefone"));
        for (String perfil : List.of("corretor", "admin")) {
            String base = "/api/v1/" + perfil;
            assertEquals(OpenApiConfig.ANUNCIOS, OpenApiConfig.grupo(base + "/imoveis/{id}/status"));
            assertEquals(OpenApiConfig.RELATORIOS, OpenApiConfig.grupo(base + "/imoveis/{id}/relatorio"));
            assertEquals(OpenApiConfig.RELATORIOS, OpenApiConfig.grupo(base + "/anuncios/painel"));
            assertEquals(OpenApiConfig.CONTATOS, OpenApiConfig.grupo(base + "/contatos/{id}/etapa"));
        }
    }

    @Test
    void textoDasPermissoes() {
        assertEquals("**Permissão do token:** nenhum token tem acesso a esta rota.", OpenApiConfig.textoPermissao(null, false));
        assertEquals("**Permissão do token:** `X_LIST` ou `Y_LIST` **e** `X_DELETE`.",
                OpenApiConfig.textoPermissao(List.of("X_LIST ou Y_LIST", "X_DELETE"), false));
        assertEquals("**Permissão do token:** `X_LIST` (e o dono do token precisa tê-la no painel).",
                OpenApiConfig.textoPermissao(List.of("X_LIST"), true));
    }
}
