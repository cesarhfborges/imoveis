package br.com.chfb.imoveis.coreapi.dto;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Aparência das faixas de topo das páginas públicas, cada uma definida à parte (aba "Topos das páginas" em
 * /admin/configuracoes). Página nula = aparência padrão. Gravada como JSON na coluna {@code configuracoes.topos}.
 */
public record ToposSite(@Valid TopoPagina home, @Valid TopoPagina anunciar) {

    private static final String COR = "^#[0-9a-fA-F]{6}$";

    /**
     * Uma faixa de topo. Textos vazios somem da faixa (exceto o título, que volta ao padrão da página).
     *
     * @param fundo           PADRAO (degradê da cor primária do tema), COR, GRADIENTE ou IMAGEM
     * @param cor1            cor sólida ou início do degradê
     * @param cor2            fim do degradê
     * @param angulo          direção do degradê, em graus
     * @param imagemUrl       imagem de fundo (upload do site ou endereço https)
     * @param imagemPosicao   parte da imagem que fica sempre visível: center, top ou bottom
     * @param sobreposicao    camada de cor sobre a imagem, de 0 a 90% (garante a leitura do texto)
     * @param corSobreposicao cor dessa camada (nula = preto)
     * @param decoracao       malha, brilhos e silhueta de prédios por cima do fundo
     * @param textoEscuro     texto escuro (para fundos claros); falso = texto branco
     * @param corDestaque     cor do trecho destacado do título (nula = degradê padrão)
     * @param altura          COMPACTA, NORMAL ou AMPLA
     * @param titulo          na página inicial, vazio = usa o slogan do site
     * @param destaque        fim do título, com a cor de destaque e o traço embaixo
     * @param mostrarSelos    mostra os selos (itens com ícone abaixo do texto)
     */
    public record TopoPagina(
            @NotNull @Pattern(regexp = "PADRAO|COR|GRADIENTE|IMAGEM") String fundo,
            @Pattern(regexp = COR) String cor1,
            @Pattern(regexp = COR) String cor2,
            @Min(0) @Max(360) Integer angulo,
            @Size(max = 500) @Pattern(regexp = "^(https?://|/)[^\\s\"'()<>\\\\]+$") String imagemUrl,
            @Pattern(regexp = "center|top|bottom") String imagemPosicao,
            @Min(0) @Max(90) Integer sobreposicao,
            @Pattern(regexp = COR) String corSobreposicao,
            boolean decoracao,
            boolean textoEscuro,
            @Pattern(regexp = COR) String corDestaque,
            @Pattern(regexp = "COMPACTA|NORMAL|AMPLA") String altura,
            @Size(max = 80) String chapeu,
            @Size(max = 120) String titulo,
            @Size(max = 60) String destaque,
            @Size(max = 300) String subtitulo,
            boolean mostrarSelos,
            @Size(max = 4) List<@Valid @NotNull Selo> selos) {
    }

    /** Item com ícone abaixo do texto da faixa (ex.: "Busca livre, sem cadastro"). */
    public record Selo(@NotBlank @Pattern(regexp = "^pi-[a-z0-9-]{1,40}$") String icone, @NotBlank @Size(max = 60) String texto) {
    }
}
