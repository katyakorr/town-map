# Фотографии, карта и шрифты

Атрибуция также доступна на странице «Источники и фотографии» (`/credits.html`). Подписи к материалам с Wikimedia Commons размещены рядом с фотографиями.

## Фотографии

Веб-файлы находятся в `frontend/media/photos/`. Копии с Wikimedia Commons уменьшены, сохранены в WebP и кадрируются при показе. Для веб-версий фотографий А.Савина применяется лицензия CC BY-SA 3.0.

| Веб-файл | Фото, автор и лицензия | Использование |
| --- | --- | --- |
| `kremlin-1820.webp`, `kremlin-900.webp` | [Маринкина башня, 2025](https://commons.wikimedia.org/wiki/File:Коломна_2025,_Маринкина_башня.jpg), Vsatinet, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Обложка главной страницы. Мобильный файл 900 px, desktop 1820 px |
| `kremlin-winter-1440.webp`, `kremlin-winter-720.webp` | Художественная обработка того же снимка Vsatinet с помощью ImageGen | Зимняя обложка главной страницы |
| `posad.webp` | [Церковь Николы на Посаде](https://commons.wikimedia.org/wiki/File:Kolomna_04-2014_img38_Posadskaya.jpg), А.Савин, Википедия, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Раздел о Посаде на главной |
| `pyatnitskie-gates.webp` | `IMG_2901.HEIC`, материал проекта | Обложка прогулки «Кремль и Посад» |
| `pastila-room.webp` | `mesto1_2.jpg`, материал проекта | Интерьер музея пастилы на главной |
| `mesto*` и `marshrut*` | Материалы проекта | Фотографии достопримечательностей и маршрутов из каталога |
| `route-1-winter.webp` — `route-7-winter.webp` | Зимние обработки обложек `marshrut1.jpg` — `marshrut5.jpg`, `mesto16_1.jpg` и `mesto8_2.jpg` с помощью ImageGen | Зимние фото в превью, на страницах маршрутов и в открытках |

Для материалов проекта сведения об авторстве и лицензии отсутствуют в исходниках.

Главная обложка использует адаптивные AVIF из `media/photos/variants/` с исходными WebP для совместимости. Промежуточные размеры зимних обложек прогулок сжаты отдельно. Полноразмерные WebP также используются при создании открыток.

Для фотографий мест и маршрутов, а также разворотов на главной, браузер выбирает файл по ширине блока и плотности экрана. В перечень входят уменьшенные WebP и оригиналы, если большое фото в WebP почти не даёт экономии. При добавлении или замене снимка в существующем наборе обновите файлы в `frontend/media/photos/variants/` и перечень размеров командой `python3 scripts/generate-photo-variants.py` (нужен Pillow с поддержкой WebP и AVIF).

## Картография и шрифты

- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Подложка главной страницы и открыток — локальная векторная выборка из [OSM API](https://api.openstreetmap.org/api/0.6/map?bbox=38.744,55.098,38.781,55.114) с полными контурами русла по OSM-отношениям 1759378 и 2853722. JSON доступен на странице источников.
- `frontend/data/walks.json` содержит шесть пешеходных линий, полученных через [OpenStreetMap Routing Service](https://routing.openstreetmap.de/) по координатам остановок проекта. «На морозе и в тепле» использует линию «Вкуса Коломны», поскольку остановки совпадают. Длины в PostgreSQL и `frontend/data/guide.json` округлены до 10 м по этим линиям. При обновлении геометрии нужно сверить оба значения. После восстановления `kolomnabackup.sql` примените SQL-файлы из `backend/migrations/` по порядку дат. Карточка «Взять с собой» использует ту же линию, что и карта сайта.
- Локальные кириллические WOFF-поднаборы [Golos Text](https://github.com/googlefonts/golos-text) и [Lora](https://github.com/cyrealtype/Lora-Cyrillic) и их лицензии находятся в `frontend/fonts/`. Поднабор Lora переименован в Guide Serif по условиям OFL.
- Лицензия Iconoir хранится рядом со спрайтом в `frontend/media/icons/`.

## 3D-модели

- Обычные GLB хранятся в `artifacts/3d/regular/`. Просмотр использует материалы из GLB и свет `frontend/media/model-light/gallery.hdr`. Постеры находятся в `frontend/media/model-posters/`.
- Зимние GLB хранятся в `artifacts/3d/winter/` с теми же именами, что и обычные. Постеры зимней коллекции отрендерены из этих моделей и находятся в `frontend/media/model-posters/winter/`.
- Сервер отдаёт модели из обеих папок по списку из `backend/models.js`. У каждого GLB свой URL с версией. Обе коллекции используют `gallery.hdr`, экспозиция и начальное кадрирование заданы для каждой коллекции в `frontend/js/models.js`.
