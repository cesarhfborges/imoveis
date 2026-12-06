package br.com.chfb.imoveis.coreapi.controller;

import br.com.chfb.imoveis.sharedkernel.security.Permissao;
import br.com.chfb.imoveis.sharedkernel.security.HasPermission;
import br.com.chfb.imoveis.coreapi.security.Permissoes;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.RegistroAuditoriaDto;
import br.com.chfb.imoveis.coreapi.entity.EventoConta;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.PermissoesForm;
import java.util.List;
import java.time.LocalDate;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import br.com.chfb.imoveis.coreapi.dto.ContaDtos.UsuarioAdminForm;
import br.com.chfb.imoveis.coreapi.dto.ContaDtos.UsuarioDto;
import br.com.chfb.imoveis.coreapi.dto.DashboardDto;
import br.com.chfb.imoveis.coreapi.dto.TipoConta;
import br.com.chfb.imoveis.coreapi.service.ExclusaoContaService;
import br.com.chfb.imoveis.coreapi.service.UsuarioService;
import br.com.chfb.imoveis.listing.service.ImovelService;
import br.com.chfb.imoveis.listing.service.PainelService;
import br.com.chfb.imoveis.sharedkernel.dto.PageResponse;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import jakarta.validation.Valid;

/** Gestão de usuários e painel geral (área /admin; permissões por tipo de conta, ver AcessoUsuarios). */
@RestController
@RequestMapping("/app/admin")
public class AdminUsuarioController {

    private final UsuarioService usuarios;
    private final ImovelService imoveis;
    private final ExclusaoContaService exclusao;

    public AdminUsuarioController(UsuarioService usuarios, ImovelService imoveis, ExclusaoContaService exclusao) {
        this.usuarios = usuarios;
        this.imoveis = imoveis;
        this.exclusao = exclusao;
    }

    @HasPermission({})
    @GetMapping("/dashboard")
    public DashboardDto dashboard(@RequestParam(defaultValue = "30") int dias, @AuthenticationPrincipal AuthUser u) {
        int periodo = PainelService.PERIODOS.contains(dias) ? dias : 30;
        // por tipo de conta: o administrador conta só como administrador (e não também como cliente e corretor)
        return new DashboardDto(usuarios.contar(), usuarios.contarPorTipo(TipoConta.CLIENTE),
                usuarios.contarPorTipo(TipoConta.ANUNCIANTE), usuarios.contarPorTipo(TipoConta.ADMIN),
                imoveis.estatisticas(null, u.id()),
                usuarios.cadastrosPorDia(LocalDate.now(PainelService.FUSO).minusDays(periodo - 1L)));
    }

    // A permissão depende do tipo da conta alvo: conferida no UsuarioService (AcessoUsuarios), com as permissões
    // carregadas do banco nesta requisição (Permissoes.doAtual()).

    @HasPermission({})
    @GetMapping("/usuarios")
    public PageResponse<UsuarioDto> listar(@RequestParam(required = false) String q,
            @RequestParam(required = false) TipoConta tipo, @RequestParam(required = false) Perfil papel,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return usuarios.buscar(q, tipo, papel, page, size, Permissoes.doAtual());
    }

    @HasPermission({})
    @GetMapping("/usuarios/{id}")
    public UsuarioDto obter(@PathVariable Long id) {
        return usuarios.obterPeloAdmin(id, Permissoes.doAtual());
    }

    @HasPermission({})
    @PostMapping("/usuarios")
    @ResponseStatus(HttpStatus.CREATED)
    public UsuarioDto criar(@Valid @RequestBody UsuarioAdminForm form, @AuthenticationPrincipal AuthUser admin) {
        return usuarios.criarPeloAdmin(form, admin, Permissoes.doAtual());
    }

    @HasPermission({})
    @PutMapping("/usuarios/{id}")
    public UsuarioDto atualizar(@PathVariable Long id, @Valid @RequestBody UsuarioAdminForm form,
            @AuthenticationPrincipal AuthUser admin) {
        return usuarios.atualizarPeloAdmin(id, form, admin, Permissoes.doAtual());
    }

    /** Permissões de um administrador: só por aqui (o PUT acima e "Meu perfil" não mexem nelas). */
    @HasPermission({ Permissao.ADMINS_PERMISSIONS })
    @PutMapping("/usuarios/{id}/permissoes")
    public UsuarioDto permissoes(@PathVariable Long id, @Valid @RequestBody PermissoesForm form,
            @AuthenticationPrincipal AuthUser admin) {
        return usuarios.atualizarPermissoes(id, form.permissoes(), admin, Permissoes.doAtual());
    }

    /** Histórico da conta (auditoria): cadastro, edições, senha, situação, permissões, tokens… do mais novo ao mais antigo. */
    @HasPermission({})
    @GetMapping("/usuarios/{id}/historico")
    public PageResponse<RegistroAuditoriaDto> historico(@PathVariable Long id,
            @RequestParam(required = false) EventoConta evento, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return usuarios.historico(id, evento, page, size, Permissoes.doAtual());
    }

    /** Desativa a conta (os anúncios e o histórico são mantidos). */
    @HasPermission({})
    @DeleteMapping("/usuarios/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desativar(@PathVariable Long id, @AuthenticationPrincipal AuthUser admin) {
        usuarios.excluir(id, admin, Permissoes.doAtual());
    }

    /** Exclusão definitiva (LGPD): apaga a conta e os dados dela. Não pode ser desfeita. */
    @HasPermission({})
    @DeleteMapping("/usuarios/{id}/definitivo")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluirDefinitivamente(@PathVariable Long id, @AuthenticationPrincipal AuthUser admin) {
        usuarios.conferirExclusaoDefinitiva(id, Permissoes.doAtual());
        exclusao.excluirDefinitivamente(id, admin);
    }
}
