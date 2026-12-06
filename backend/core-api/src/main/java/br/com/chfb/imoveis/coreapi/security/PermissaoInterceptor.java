package br.com.chfb.imoveis.coreapi.security;

import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

import br.com.chfb.imoveis.sharedkernel.exception.BusinessException;
import br.com.chfb.imoveis.sharedkernel.security.HasPermission;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Confere {@link HasPermission}:
 * <ul>
 *     <li>nas rotas de admin da sessão ({@code /app/admin/**}): a segurança por URL já garantiu o perfil ADMIN; aqui
 *     entra a permissão do endpoint ({@link Permissao#ADMINISTRADOR} sempre passa);</li>
 *     <li>em toda a API aberta ({@code /api/v1/**}): o <b>escopo do token</b> (as permissões dele que valem agora, ver
 *     {@code EscoposToken}).</li>
 * </ul>
 * Rota sem a anotação fica fechada: na sessão exige ADMINISTRADOR; com token, não é aceita.
 */
public class PermissaoInterceptor implements HandlerInterceptor {

    static final String ADMIN_SESSAO = "/app/admin/";
    static final String API = "/api/v1/";

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        if (!(handler instanceof HandlerMethod metodo)) {
            return true;
        }
        String caminho = caminho(req);
        boolean token = comecaCom(caminho, API);
        if (!token && !comecaCom(caminho, ADMIN_SESSAO)) {
            return true;
        }
        Set<Permissao> minhas = Permissoes.doAtual();
        if (!token && minhas.contains(Permissao.ADMINISTRADOR)) {
            return true;
        }
        HasPermission daClasse = AnnotatedElementUtils.findMergedAnnotation(metodo.getBeanType(), HasPermission.class);
        HasPermission doMetodo = AnnotatedElementUtils.findMergedAnnotation(metodo.getMethod(), HasPermission.class);
        if (daClasse == null && doMetodo == null) {
            throw new BusinessException(403, token ? "Esta rota não aceita token da API."
                    : "Somente administradores com acesso total podem usar este recurso.");
        }
        // classe e método se somam: é preciso atender aos dois (em cada um, basta uma das permissões listadas)
        exigir(daClasse, minhas, token);
        exigir(doMetodo, minhas, token);
        return true;
    }

    private static void exigir(HasPermission anotacao, Set<Permissao> minhas, boolean token) {
        if (anotacao != null && anotacao.value().length > 0 && Arrays.stream(anotacao.value()).noneMatch(minhas::contains)) {
            String nomes = Arrays.stream(anotacao.value()).map(Enum::name).collect(Collectors.joining(" ou "));
            throw new BusinessException(403, token ? "Este token não tem a permissão necessária (" + nomes + ")."
                    : "Você não tem permissão para esta ação (" + nomes + ").");
        }
    }

    private static String caminho(HttpServletRequest req) {
        return req.getRequestURI().substring(req.getContextPath().length());
    }

    private static boolean comecaCom(String caminho, String prefixo) {
        return caminho.startsWith(prefixo) || caminho.equals(prefixo.substring(0, prefixo.length() - 1));
    }

}
