# Buraqui

MVP acadêmico de zeladoria urbana da UVV. O cidadão registra um buraco por foto e acompanha seu protocolo no mesmo painel em que a gestão consulta o mapa e atualiza os chamados.

**[Abrir a demonstração](https://erlon90.github.io/buraqui-mvp/)**

## Roteiro de apresentação

1. No **Painel**, selecione **Registrar ocorrência** e escolha uma foto JPG, PNG ou WebP de até 15 MB. A [foto ilustrativa do projeto](./assets/buraco.webp) também pode ser usada.
2. Aguarde cerca de 2,4 segundos. Para qualquer imagem válida, a demonstração mostra **“Problema identificado: buraco em via pública.”**
3. Escolha uma rua de Vila Velha em **Localização simulada** e confirme o registro. O painel apresenta o protocolo, a foto e o status **Em análise**. Use **Ver no mapa** para localizar o ponto.
4. Para demonstrar o agrupamento, registre outra foto na mesma rua. Cada opção representa uma coordenada fixa. Relatos a até 15 m de um chamado aberto somam um relato ao protocolo e atualizam a foto. Um novo relato após a conclusão gera outro protocolo.
5. Abra o chamado, selecione **Em manutenção** ou **Concluído** e salve. Confira os indicadores do painel. Na aba **Mapa**, o mapa de calor pondera os pontos pelo número de relatos. A aba **Ocorrências** permite buscar, filtrar e exportar o resultado em CSV ou JSON.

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
