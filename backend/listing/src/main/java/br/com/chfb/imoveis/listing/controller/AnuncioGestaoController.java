package br.com.chfb.imoveis.listing.controller;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import br.com.chfb.imoveis.sharedkernel.security.Permissao;
import br.com.chfb.imoveis.sharedkernel.security.HasPermission;
import br.com.chfb.imoveis.listing.dto.ContatoDto;
import br.com.chfb.imoveis.listing.dto.EtapaContatoForm;
import br.com.chfb.imoveis.listing.entity.EtapaContato;
import br.com.chfb.imoveis.listing.dto.EstatisticasAnuncios;
import br.com.chfb.imoveis.listing.dto.ImovelDetalhe;
import br.com.chfb.imoveis.listing.dto.ImovelFiltro;
import br.com.chfb.imoveis.listing.dto.ImovelForm;
import br.com.chfb.imoveis.listing.dto.ImovelResumo;
import br.com.chfb.imoveis.listing.dto.PainelAnuncios;
import br.com.chfb.imoveis.listing.dto.RelatorioAnuncio;
import br.com.chfb.imoveis.listing.dto.StatusForm;
import br.com.chfb.imoveis.listing.service.ContatoService;
import br.com.chfb.imoveis.listing.service.ImovelService;
import br.com.chfb.imoveis.listing.service.PainelService;
import br.com.chfb.imoveis.sharedkernel.dto.PageResponse;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;

/**
 * Gestão de anúncios. As mesmas rotas atendem:
 * <ul>
 *     <li>{@code /app/corretor} e {@code /api/v1/corretor}: perfil CORRETOR, somente os próprios anúncios;</li>
 *     <li>{@code /app/admin} e {@code /api/v1/admin}: perfil ADMIN, anúncios de todos.</li>
 * </ul>
 * Quem pode chamar cada prefixo é definido na configuração de segurança; o serviço
 * aplica a regra "dono ou administrador" em cada operação.
 */
@RestController
@RequestMapping({"/app/corretor", "/app/admin", "/api/v1/corretor", "/api/v1/admin"})
public class AnuncioGestaoController {

    private final ImovelService imoveis;
    private final ContatoService contatos;
    private final PainelService painel;

    public AnuncioGestaoController(ImovelService imoveis, ContatoService contatos, PainelService painel) {
        this.imoveis = imoveis;
        this.contatos = contatos;
        this.painel = painel;
    }

    @Operation(summary = "Lista anúncios (corretor: os seus; administração: todos), com os filtros da busca")
    @HasPermission({ Permissao.ANUNCIOS_LIST })
    @GetMapping("/imoveis")
    public PageResponse<ImovelResumo> listar(@ModelAttribute ImovelFiltro filtro, @AuthenticationPrincipal AuthUser u) {
        return u.isAdmin() ? imoveis.buscarAdmin(filtro) : imoveis.buscarDoAnunciante(u.id(), filtro);
    }

    @Operation(summary = "Dados completos de um anúncio para edição")
    @HasPermission({ Permissao.ANUNCIOS_LIST })
    @GetMapping("/imoveis/{id}")
    public ImovelDetalhe detalhe(@PathVariable Long id, @AuthenticationPrincipal AuthUser u) {
        return imoveis.detalheParaEdicao(id, u);
    }

    @Operation(summary = "Cadastra um anúncio")
    @HasPermission({ Permissao.ANUNCIOS_CREATE })
    @PostMapping("/imoveis")
    @ResponseStatus(HttpStatus.CREATED)
    public ImovelDetalhe criar(@Valid @RequestBody ImovelForm form, @AuthenticationPrincipal AuthUser u) {
        return imoveis.criar(form, u);
    }

    @Operation(summary = "Atualiza um anúncio")
    @HasPermission({ Permissao.ANUNCIOS_UPDATE })
    @PutMapping("/imoveis/{id}")
    public ImovelDetalhe atualizar(@PathVariable Long id, @Valid @RequestBody ImovelForm form,
            @AuthenticationPrincipal AuthUser u) {
        return imoveis.atualizar(id, form, u);
    }

    @Operation(summary = "Muda a situação do anúncio (ativo, pausado, vendido…)")
    @HasPermission({ Permissao.ANUNCIOS_STATUS })
    @PatchMapping("/imoveis/{id}/status")
    public ImovelDetalhe status(@PathVariable Long id, @Valid @RequestBody StatusForm form,
            @AuthenticationPrincipal AuthUser u) {
        return imoveis.alterarStatus(id, form, u);
    }

    @Operation(summary = "Exclui um anúncio")
    @HasPermission({ Permissao.ANUNCIOS_DELETE })
    @DeleteMapping("/imoveis/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id, @AuthenticationPrincipal AuthUser u) {
        imoveis.excluir(id, u);
    }

    /** Relatório de um anúncio (dono ou administrador). {@code dias}: 7, 30 ou 90. */
    @Operation(summary = "Relatório de um anúncio (visitas, contatos, favoritos) em 7, 30 ou 90 dias")
    @HasPermission({ Permissao.ANUNCIOS_REPORT })
    @GetMapping("/imoveis/{id}/relatorio")
    public RelatorioAnuncio relatorio(@PathVariable Long id, @RequestParam(defaultValue = "30") int dias,
            @AuthenticationPrincipal AuthUser u) {
        return imoveis.relatorio(id, dias, u);
    }

    @Operation(summary = "Estatísticas gerais dos anúncios")
    @HasPermission({ Permissao.ANUNCIOS_REPORT })
    @GetMapping("/anuncios/estatisticas")
    public EstatisticasAnuncios estatisticas(@AuthenticationPrincipal AuthUser u) {
        return imoveis.estatisticas(u.isAdmin() ? null : u.id(), u.id());
    }

    /** Gráficos do painel: corretor vê só os próprios anúncios; administrador vê todos. {@code dias}: 7, 30 ou 90. */
    @Operation(summary = "Dados dos gráficos do painel de anúncios em 7, 30 ou 90 dias")
    @HasPermission({ Permissao.ANUNCIOS_LIST })
    @GetMapping("/anuncios/painel")
    public PainelAnuncios painel(@RequestParam(defaultValue = "30") int dias, @AuthenticationPrincipal AuthUser u) {
        return painel.painel(u.isAdmin() ? null : u.id(), dias);
    }

    @Operation(summary = "Lista os contatos recebidos, opcionalmente por etapa")
    @HasPermission({ Permissao.CONTATOS_LIST })
    @GetMapping("/contatos")
    public PageResponse<ContatoDto> contatos(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size, @RequestParam(required = false) EtapaContato etapa,
            @AuthenticationPrincipal AuthUser u) {
        return contatos.listar(u, etapa, page, size);
    }

    /** Quantos contatos há em cada etapa (para o filtro da página de contatos). */
    @Operation(summary = "Quantos contatos há em cada etapa")
    @HasPermission({ Permissao.CONTATOS_LIST })
    @GetMapping("/contatos/etapas")
    public Map<EtapaContato, Long> contatosPorEtapa(@AuthenticationPrincipal AuthUser u) {
        return contatos.contarPorEtapa(u);
    }

    /** Muda a etapa e as anotações de um contato recebido. */
    @Operation(summary = "Muda a etapa e as anotações de um contato")
    @HasPermission({ Permissao.CONTATOS_UPDATE })
    @PatchMapping("/contatos/{id}/etapa")
    public ContatoDto mudarEtapa(@PathVariable Long id, @Valid @RequestBody EtapaContatoForm form,
            @AuthenticationPrincipal AuthUser u) {
        return contatos.mudarEtapa(id, form, u);
    }

    @Operation(summary = "Marca um contato como lido ou não lido")
    @HasPermission({ Permissao.CONTATOS_UPDATE })
    @PatchMapping("/contatos/{id}")
    public ContatoDto marcarLido(@PathVariable Long id, @RequestParam(defaultValue = "true") boolean lido,
            @AuthenticationPrincipal AuthUser u) {
        return contatos.marcarLido(id, lido, u);
    }
}
