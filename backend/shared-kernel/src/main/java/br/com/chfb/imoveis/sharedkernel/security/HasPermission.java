package br.com.chfb.imoveis.sharedkernel.security;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Permissão exigida por um endpoint da administração ({@code /app/admin/**} e {@code /api/v1/admin/**}):
 * <pre>
 * &#64;HasPermission({Permissao.FINANCEIRAS_UPDATE})
 * &#64;PutMapping("/app/admin/financeiras/{id}")
 * </pre>
 * <ul>
 *     <li>basta <b>uma</b> das permissões listadas;</li>
 *     <li>{@link Permissao#ADMINISTRADOR} vale sempre, sem precisar listá-la;</li>
 *     <li>lista vazia ({@code @HasPermission({})}) = qualquer administrador (a regra fina fica no serviço, como em
 *     pessoas, onde a permissão depende do tipo da conta alvo);</li>
 *     <li>endpoint de admin <b>sem</b> a anotação exige ADMINISTRADOR (fechado por padrão).</li>
 * </ul>
 * Só vale nas rotas de admin: o mesmo método pode atender {@code /app/corretor} (que segue só o perfil). Conferida por
 * {@code PermissaoInterceptor} no core-api, com as permissões lidas do banco a cada requisição.
 * <p>
 * Na classe e no método, as duas se somam: com {@code @HasPermission({Permissao.CLIENTES_LIST})} na classe e
 * {@code @HasPermission({Permissao.CLIENTES_DELETE})} no método, o método exige CLIENTES_LIST <b>e</b> CLIENTES_DELETE.
 */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target({ ElementType.METHOD, ElementType.TYPE })
public @interface HasPermission {

    Permissao[] value();
}
