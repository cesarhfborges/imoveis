package br.com.chfb.imoveis.listing.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import br.com.chfb.imoveis.listing.dto.RelatorioAnuncio.ItemQualidade;
import br.com.chfb.imoveis.listing.dto.RelatorioAnuncio.Qualidade;
import br.com.chfb.imoveis.listing.entity.Imovel;

/**
 * Nota de qualidade do anúncio (0 a 100): percentual dos itens do checklist atendidos, cada um com a situação atual
 * e o que fazer para melhorar. O modo demonstração do front repete estas regras (core/demo).
 */
final class QualidadeAnuncio {

    static final int FOTOS_IDEAL = 8;
    static final int DESCRICAO_IDEAL = 300;
    static final int CARACTERISTICAS_IDEAL = 5;
    static final int TITULO_IDEAL = 25;

    private QualidadeAnuncio() {
    }

    /** Chamar dentro de transação: lê fotos e características (coleções lazy). */
    static Qualidade avaliar(Imovel i) {
        List<ItemQualidade> itens = new ArrayList<>();

        int fotos = i.getFotos().size();
        itens.add(new ItemQualidade("fotos", "Pelo menos " + FOTOS_IDEAL + " fotos", fotos >= FOTOS_IDEAL,
                fotos == 0 ? "O anúncio não tem fotos."
                        : fotos >= FOTOS_IDEAL ? fotos + " fotos."
                        : "Tem " + fotos + (fotos == 1 ? " foto" : " fotos") + "; mostre todos os ambientes, a fachada e as áreas comuns."));

        int titulo = texto(i.getTitulo()).length();
        itens.add(new ItemQualidade("titulo", "Título descritivo", titulo >= TITULO_IDEAL,
                titulo >= TITULO_IDEAL ? "Título com " + titulo + " caracteres."
                        : "Título curto (" + titulo + " caracteres); diga o tipo, o diferencial e a região."));

        int descricao = texto(i.getDescricao()).length();
        itens.add(new ItemQualidade("descricao", "Descrição completa", descricao >= DESCRICAO_IDEAL,
                descricao == 0 ? "Sem descrição."
                        : descricao >= DESCRICAO_IDEAL ? "Descrição com " + descricao + " caracteres."
                        : "Descrição com " + descricao + " caracteres; o ideal é " + DESCRICAO_IDEAL + " ou mais."));

        int caracteristicas = i.getCaracteristicas().size();
        itens.add(new ItemQualidade("caracteristicas", "Características marcadas", caracteristicas >= CARACTERISTICAS_IDEAL,
                caracteristicas + (caracteristicas == 1 ? " característica" : " características")
                        + (caracteristicas >= CARACTERISTICAS_IDEAL ? "." : "; marque pelo menos " + CARACTERISTICAS_IDEAL + " (piscina, portaria, varanda…).")));

        boolean area = positivo(i.getAreaUtil());
        itens.add(new ItemQualidade("area", "Área útil informada", area,
                area ? i.getAreaUtil().stripTrailingZeros().toPlainString() + " m²." : "Sem área útil: o anúncio fica sem valor do m² e fora do filtro por área."));

        boolean endereco = preenchido(i.getEndereco()) && preenchido(i.getNumero()) && preenchido(i.getCep());
        itens.add(new ItemQualidade("endereco", "Endereço completo", endereco,
                endereco ? "Endereço, número e CEP preenchidos." : "Falta " + faltando(i) + "."));

        boolean mapa = i.getLatitude() != null && i.getLongitude() != null;
        itens.add(new ItemQualidade("mapa", "Localização no mapa", mapa,
                mapa ? "Aparece no mapa da busca." : "Sem ponto no mapa: o anúncio não aparece em \"Ver no mapa\"."));

        long ok = itens.stream().filter(ItemQualidade::ok).count();
        return new Qualidade((int) Math.round(ok * 100.0 / itens.size()), itens);
    }

    private static String faltando(Imovel i) {
        List<String> falta = new ArrayList<>();
        if (!preenchido(i.getEndereco())) falta.add("o endereço");
        if (!preenchido(i.getNumero())) falta.add("o número");
        if (!preenchido(i.getCep())) falta.add("o CEP");
        return falta.size() == 1 ? falta.get(0)
                : String.join(", ", falta.subList(0, falta.size() - 1)) + " e " + falta.get(falta.size() - 1);
    }

    /** Texto sem marcação HTML (a descrição é texto rico) e sem espaços repetidos. */
    private static String texto(String s) {
        return s == null ? "" : s.replaceAll("<[^>]*>", " ").replaceAll("&nbsp;", " ").replaceAll("\\s+", " ").trim();
    }

    private static boolean preenchido(String s) {
        return s != null && !s.isBlank();
    }

    private static boolean positivo(BigDecimal v) {
        return v != null && v.signum() > 0;
    }
}
