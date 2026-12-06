package br.com.chfb.imoveis.sharedkernel.security;

import java.util.Collection;
import java.util.EnumSet;
import java.util.Set;

/**
 * Perfis de acesso. Regras para o login:
 * <ul>
 *     <li>ADMIN pode entrar como ADMIN, CORRETOR ou CLIENTE;</li>
 *     <li>CORRETOR (corretor ou imobiliária) entra apenas como CORRETOR: conta de anunciante não é conta de cliente;</li>
 *     <li>CLIENTE entra apenas como CLIENTE.</li>
 * </ul>
 * A sessão (ou o token) carrega somente o perfil escolhido no login.
 */
public enum Perfil {
    CLIENTE,
    CORRETOR,
    ADMIN;

    public String authority() {
        return "ROLE_" + name();
    }

    /** Perfis com os quais um usuário que possui os papéis informados pode entrar. */
    public static Set<Perfil> permitidosPara(Collection<Perfil> papeis) {
        EnumSet<Perfil> permitidos = EnumSet.noneOf(Perfil.class);
        if (papeis == null) {
            return permitidos;
        }
        if (papeis.contains(ADMIN)) {
            permitidos.addAll(EnumSet.allOf(Perfil.class));
            return permitidos;
        }
        // anunciante (corretor/imobiliária) e cliente são contas separadas: o papel CORRETOR exclui o de cliente,
        // mesmo que um cadastro antigo ainda traga os dois
        if (papeis.contains(CORRETOR)) {
            permitidos.add(CORRETOR);
        } else if (papeis.contains(CLIENTE)) {
            permitidos.add(CLIENTE);
        }
        return permitidos;
    }
}
