# Buraqui

MVP acadêmico de zeladoria urbana da UVV. O cidadão registra um buraco por foto, toque rápido ou comando de voz e acompanha seu protocolo no mesmo painel em que a gestão consulta o mapa e atualiza os chamados.

**[Abrir a demonstração](https://erlon90.github.io/buraqui-mvp/)**

## Roteiro de apresentação

1. **Foto**: no **Painel**, selecione **Registrar com foto** e escolha uma foto JPG, PNG ou WebP de até 15 MB. A [foto ilustrativa do projeto](./assets/buraco.webp) também pode ser usada. Aguarde cerca de 2,4 segundos para a análise simulada (**“Problema identificado: buraco em via pública.”**), escolha a rua em **Localização simulada** e confirme.
2. **Toque rápido**: no **Painel**, clique em **Toque rápido** para salvar imediatamente o local atual simulado sem interromper o deslocamento. O ponto aparece em **Locais salvos por toque rápido** e como marcador pontilhado no mapa. Depois, clique em **Completar cadastro** (na lista ou no marcador) para adicionar observação e/ou foto opcional e concluir o chamado.
3. **Comando de voz**: no **Painel**, clique em **Por voz**, depois em **Iniciar gravação**, fale a frase de exemplo — **“Reportar buraco na faixa da direita da Rua 15 de Novembro, no Centro.”** — e clique em **Finalizar e transcrever**. A demonstração simula a transcrição via IA (Whisper), pré-seleciona **Rua 15 de Novembro · Centro** e anexa o texto transcrito ao protocolo.
4. **Agrupamento espacial**: registre outra ocorrência na mesma rua (por foto, toque rápido ou voz). Cada opção representa uma coordenada fixa. Relatos a até 15 m de um chamado aberto somam um relato ao protocolo sem apagar a foto existente. Um novo relato após a conclusão gera outro protocolo.
5. **Gestão e exportação**: abra qualquer chamado, selecione **Em manutenção** ou **Concluído** e salve. Confira os indicadores do painel. Na aba **Mapa**, o mapa de calor pondera os pontos pelo número de relatos. A aba **Ocorrências** permite buscar, filtrar e exportar o resultado em CSV ou JSON (incluindo canal de registro e observação/transcrição).

## Dados da demonstração

O primeiro acesso cria 12 chamados fictícios. Fotos e alterações ficam no IndexedDB do navegador. O mapa, os ícones, a fonte e a foto ilustrativa são arquivos estáticos incluídos no projeto. A aplicação dispensa chaves, backend, GPS e chamadas a serviços externos.

Para ensaiar a partir dos dados iniciais sem apagar seus registros, abra uma nova sessão de navegação privada. Encerre todas as janelas privadas antes de repetir o ensaio em outra sessão.

## Executar e publicar

Na raiz do repositório, execute `python -m http.server 8000` e abra `http://localhost:8000`. O navegador carrega os módulos JavaScript por HTTP. O GitHub Pages publica diretamente a raiz da branch `main`.

## Créditos

- Cartografia de Vila Velha produzida a partir de dados dos [colaboradores do OpenStreetMap](https://www.openstreetmap.org/copyright), sob ODbL. O mapa cobre um recorte local para que a demonstração funcione sem um servidor de mapas.
- Foto ilustrativa de Montréal, disponibilizada em domínio público e redimensionada para WebP. [Arquivo original no Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Pothole_in_Villeray,_Montr%C3%A9al.jpg).
- Leaflet, Leaflet.heat, ícones Lucide e fonte Inter distribuídos com suas [licenças](./assets/licenses/).
- O [MVP inicial do Buraqui](https://github.com/kauaputtin/buraqui) serviu como referência para o fluxo de acompanhamento.
