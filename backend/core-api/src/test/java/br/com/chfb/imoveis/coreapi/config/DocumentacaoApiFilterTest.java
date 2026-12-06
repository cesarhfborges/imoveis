package br.com.chfb.imoveis.coreapi.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import br.com.chfb.imoveis.coreapi.entity.Configuracao;
import br.com.chfb.imoveis.coreapi.service.ConfiguracaoService;

/** Liga/desliga da documentação da API (regra da aba Regras). */
class DocumentacaoApiFilterTest {

    private final Configuracao config = new Configuracao();
    private final ConfiguracaoService servico = mock(ConfiguracaoService.class);
    private final DocumentacaoApiFilter filtro = new DocumentacaoApiFilter(servico);

    DocumentacaoApiFilterTest() {
        when(servico.atual()).thenReturn(config);
    }

    private MockHttpServletResponse chamar(String caminho) throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", caminho);
        MockHttpServletResponse res = new MockHttpServletResponse();
        filtro.doFilter(req, res, new MockFilterChain());
        return res;
    }

    @Test
    void desligadaResponde404() throws Exception {
        config.setDocumentacaoApi(false);
        assertEquals(404, chamar("/api/docs/openapi.json").getStatus());
        assertEquals(404, chamar("/api/docs/swagger-ui/index.html").getStatus());
    }

    @Test
    void ligadaPassaEARaizLevaAInterface() throws Exception {
        config.setDocumentacaoApi(true);
        assertEquals(200, chamar("/api/docs/openapi.json").getStatus());
        MockHttpServletResponse raiz = chamar("/api/docs");
        assertEquals(302, raiz.getStatus());
        assertEquals("/api/docs/swagger-ui/index.html", raiz.getRedirectedUrl());
    }

    @Test
    void naoMexeNaApi() throws Exception {
        config.setDocumentacaoApi(false);
        assertEquals(200, chamar("/api/v1/imoveis").getStatus());
    }
}
