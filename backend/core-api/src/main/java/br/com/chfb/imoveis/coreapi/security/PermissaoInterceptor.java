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
 * Confere {@link HasPermission} nas rotas de admin. A segurança por URL já garantiu o perfil ADMIN; aqui entra a
 * permissão do endpoint. Rota de admin sem a anotação exige {@link Permissao#ADMINISTRADOR}.
 */
public class PermissaoInterceptor implements HandlerInterceptor {

    static final String[] PREFIXOS = { "/app/admin/", "/api/v1/admin/" };

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        if (!(handler instanceof HandlerMethod metodo) || !rotaDeAdmin(req)) {
            return true;
        }
        Set<Permissao> minhas = Permissoes.doAtual();
        if (minhas.contains(Permissao.ADMINISTRADOR)) {
            return true;
        }
        HasPermission daClasse = AnnotatedElementUtils.findMergedAnnotation(metodo.getBeanType(), HasPermission.class);
        HasPermission doMetodo = AnnotatedElementUtils.findMergedAnnotation(metodo.getMethod(), HasPermission.class);
        if (daClasse == null && doMetodo == null) {
            throw new BusinessException(403, "Somente administradores com acesso total podem usar este recurso.");
        }
        // classe e método se somam: é preciso atender aos dois (em cada um, basta uma das permissões listadas)
        exigir(daClasse, minhas);
        exigir(doMetodo, minhas);
        return true;
    }

    private static void exigir(HasPermission anotacao, Set<Permissao> minhas) {
        if (anotacao != null && anotacao.value().length > 0 && Arrays.stream(anotacao.value()).noneMatch(minhas::contains)) {
            String nomes = Arrays.stream(anotacao.value()).map(Enum::name).collect(Collectors.joining(" ou "));
            throw new BusinessException(403, "Você não tem permissão para esta ação (" + nomes + ").");
        }
    }

    static boolean rotaDeAdmin(HttpServletRequest req) {
        String caminho = req.getRequestURI().substring(req.getContextPath().length());
        return Arrays.stream(PREFIXOS).anyMatch(p -> caminho.startsWith(p) || caminho.equals(p.substring(0, p.length() - 1)));
    }
}
