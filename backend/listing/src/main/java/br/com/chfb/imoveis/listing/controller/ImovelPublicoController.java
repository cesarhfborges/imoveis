package br.com.chfb.imoveis.listing.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import br.com.chfb.imoveis.listing.dto.ContatoDto;
import br.com.chfb.imoveis.listing.dto.ContatoForm;
import br.com.chfb.imoveis.listing.dto.ImovelDetalhe;
import br.com.chfb.imoveis.listing.dto.ImovelFiltro;
import br.com.chfb.imoveis.listing.dto.ImovelResumo;
import br.com.chfb.imoveis.listing.dto.OpcoesBusca;
import br.com.chfb.imoveis.listing.service.ContatoService;
import br.com.chfb.imoveis.listing.service.ImovelService;
import br.com.chfb.imoveis.sharedkernel.dto.PageResponse;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import br.com.chfb.imoveis.sharedkernel.security.HasPermission;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;

/**
 * Consulta pública de anúncios. Os escopos ({@code @HasPermission}) só valem com token, em {@code /api/v1/imoveis}.
 * <ul>
 *     <li>{@code /app/public/imoveis}: usado pelo site (sem login);</li>
 *     <li>{@code /api/v1/imoveis}: API aberta, exige token Bearer.</li>
 * </ul>
 */
@RestController
@RequestMapping({"/app/public/imoveis", "/api/v1/imoveis"})
public class ImovelPublicoController {

    private final ImovelService imoveis;
    private final ContatoService contatos;

    public ImovelPublicoController(ImovelService imoveis, ContatoService contatos) {
        this.imoveis = imoveis;
        this.contatos = contatos;
    }

    @HasPermission({ Permissao.IMOVEIS_CONSULTA })
    @Operation(summary = "Busca anúncios publicados (paginado), com os mesmos filtros do site")
    @GetMapping
    public PageResponse<ImovelResumo> buscar(@ModelAttribute ImovelFiltro filtro) {
        return imoveis.buscarPublico(filtro);
    }

    @HasPermission({ Permissao.IMOVEIS_CONSULTA })
    @Operation(summary = "Anúncios em destaque")
    @GetMapping("/destaques")
    public List<ImovelResumo> destaques(@RequestParam(defaultValue = "8") int limite) {
        return imoveis.destaques(limite);
    }

    @HasPermission({ Permissao.IMOVEIS_CONSULTA })
    @Operation(summary = "Opções disponíveis para os filtros da busca (cidades, bairros, tipos…)")
    @GetMapping("/opcoes")
    public OpcoesBusca opcoes() {
        return imoveis.opcoes();
    }

    @HasPermission({ Permissao.IMOVEIS_CONSULTA })
    @Operation(summary = "Quantos anúncios há de cada tipo para os filtros informados")
    @GetMapping("/contagem-tipos")
    public List<ImovelService.ContagemTipo> contagemTipos(@ModelAttribute ImovelFiltro filtro) {
        return imoveis.contagemPorTipo(filtro);
    }

    @HasPermission({ Permissao.IMOVEIS_CONSULTA })
    @Operation(summary = "Anúncios com localização para exibir no mapa")
    @GetMapping("/mapa")
    public List<ImovelResumo> mapa(@ModelAttribute ImovelFiltro filtro) {
        return imoveis.paraMapa(filtro);
    }

    @HasPermission({ Permissao.IMOVEIS_CONSULTA })
    @Operation(summary = "Anúncios parecidos com o informado")
    @GetMapping("/{id}/similares")
    public List<ImovelResumo> similares(@PathVariable Long id) {
        return imoveis.similares(id, 4);
    }

    @HasPermission({ Permissao.IMOVEIS_CONSULTA })
    @Operation(summary = "Dados completos de um anúncio publicado")
    @GetMapping("/{id}")
    public ImovelDetalhe detalhe(@PathVariable Long id, @AuthenticationPrincipal AuthUser usuario) {
        return imoveis.detalhePublico(id, usuario);
    }

    /** Telefone completo do anunciante (exige login quando o site está em MOSTRAR_APENAS_LOGADO). */
    @HasPermission({ Permissao.IMOVEIS_CONTATO })
    @Operation(summary = "Telefone completo do anunciante")
    @GetMapping("/{id}/telefone")
    public TelefoneAnunciante telefone(@PathVariable Long id, @AuthenticationPrincipal AuthUser usuario) {
        return new TelefoneAnunciante(imoveis.telefoneAnunciante(id, usuario));
    }

    public record TelefoneAnunciante(String telefone) {
    }

    @HasPermission({ Permissao.IMOVEIS_CONTATO })
    @Operation(summary = "Envia uma mensagem de contato ao anunciante")
    @PostMapping("/{id}/contato")
    @ResponseStatus(HttpStatus.CREATED)
    public ContatoDto contato(@PathVariable Long id, @Valid @RequestBody ContatoForm form,
            @AuthenticationPrincipal AuthUser usuario) {
        return contatos.enviar(id, form, usuario);
    }
}
