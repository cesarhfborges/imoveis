package br.com.chfb.imoveis.coreapi.config;

import java.io.IOException;

import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.filter.OncePerRequestFilter;

import br.com.chfb.imoveis.coreapi.security.JsonErrorWriter;
import br.com.chfb.imoveis.coreapi.service.ConfiguracaoService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Liga/desliga da documentação da API aberta ({@code /api/docs/**}, regra "Documentação da API" em
 * /admin/configuracoes): desligada, responde 404 como se a rota não existisse. A API em si não é afetada.
 */
public class DocumentacaoApiFilter extends OncePerRequestFilter {

    public static final String PREFIXO = "/api/docs";

    private final ConfiguracaoService config;

    public DocumentacaoApiFilter(ConfiguracaoService config) {
        this.config = config;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        String caminho = req.getRequestURI().substring(req.getContextPath().length());
        return !(caminho.equals(PREFIXO) || caminho.startsWith(PREFIXO + "/"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if (!config.atual().isDocumentacaoApi()) {
            JsonErrorWriter.write(req, res, 404, "Not Found", "A documentação da API está desativada neste site.");
            return;
        }
        // /api/docs sem o nome da página leva à interface do Swagger
        String caminho = req.getRequestURI().substring(req.getContextPath().length());
        if (caminho.equals(PREFIXO) || caminho.equals(PREFIXO + "/")) {
            res.sendRedirect(req.getContextPath() + PREFIXO + "/swagger-ui/index.html");
            return;
        }
        chain.doFilter(req, res);
    }

    @Configuration
    static class Registro {

        @Bean
        FilterRegistrationBean<DocumentacaoApiFilter> documentacaoApiFilter(ConfiguracaoService config) {
            FilterRegistrationBean<DocumentacaoApiFilter> r = new FilterRegistrationBean<>(new DocumentacaoApiFilter(config));
            r.addUrlPatterns(PREFIXO, PREFIXO + "/*");
            r.setName("documentacaoApiFilter");
            return r;
        }
    }
}
