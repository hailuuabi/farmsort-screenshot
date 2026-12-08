// Trang gallery screenshot. Dữ liệu lấy từ window.GALLERY_DATA (file images.js do build.ps1 sinh ra).
(function ()
{
    const ALL_GROUP = "__all__";

    const galleryData = window.GALLERY_DATA || { items: [] };
    const allItems = galleryData.items;

    const gridElement = document.getElementById("grid");
    const emptyText = document.getElementById("emptyText");
    const infoText = document.getElementById("infoText");
    const searchInput = document.getElementById("searchInput");
    const sortSelect = document.getElementById("sortSelect");
    const groupTabs = document.getElementById("groupTabs");

    const lightbox = document.getElementById("lightbox");
    const lightboxImg = document.getElementById("lightboxImg");
    const lightboxText = document.getElementById("lightboxText");
    const downloadLink = document.getElementById("downloadLink");
    const copyLinkButton = document.getElementById("copyLinkButton");

    let currentGroup = ALL_GROUP;
    let visibleItems = [];
    let lightboxIndex = -1;

    // ---------- Lọc + sắp xếp ----------

    // Trả về hàm kiểm tra một item có khớp ô tìm kiếm không.
    // Hỗ trợ: "12" (đúng level 12), "100-120" (khoảng level), chữ bất kỳ (tìm trong tên).
    function buildSearchFilter(searchText)
    {
        const text = searchText.trim().toLowerCase();
        if (text === "")
        {
            return function () { return true; };
        }

        const rangeMatch = text.match(/^(\d+)\s*-\s*(\d+)$/);
        if (rangeMatch)
        {
            const fromLevel = parseInt(rangeMatch[1], 10);
            const toLevel = parseInt(rangeMatch[2], 10);
            return function (item)
            {
                return item.level !== null && item.level >= fromLevel && item.level <= toLevel;
            };
        }

        if (/^\d+$/.test(text))
        {
            const level = parseInt(text, 10);
            return function (item)
            {
                return item.level === level;
            };
        }

        return function (item)
        {
            return item.name.toLowerCase().includes(text) || item.group.toLowerCase().includes(text);
        };
    }

    function compareByLevel(itemA, itemB)
    {
        const levelA = itemA.level === null ? Number.MAX_SAFE_INTEGER : itemA.level;
        const levelB = itemB.level === null ? Number.MAX_SAFE_INTEGER : itemB.level;
        if (levelA !== levelB)
        {
            return levelA - levelB;
        }
        return itemA.name.localeCompare(itemB.name);
    }

    function refreshVisibleItems()
    {
        const searchFilter = buildSearchFilter(searchInput.value);

        visibleItems = allItems.filter(function (item)
        {
            if (currentGroup !== ALL_GROUP && item.group !== currentGroup)
            {
                return false;
            }
            return searchFilter(item);
        });

        const sortMode = sortSelect.value;
        if (sortMode === "newest")
        {
            visibleItems.sort(function (itemA, itemB)
            {
                return itemB.modified.localeCompare(itemA.modified);
            });
        }
        else
        {
            visibleItems.sort(compareByLevel);
            if (sortMode === "desc")
            {
                visibleItems.reverse();
            }
        }

        renderGrid();
    }

    // ---------- Vẽ giao diện ----------

    function renderGroupTabs()
    {
        const groupNames = [];
        allItems.forEach(function (item)
        {
            if (!groupNames.includes(item.group))
            {
                groupNames.push(item.group);
            }
        });

        // Chỉ có 1 nhóm thì không cần hiện tab
        if (groupNames.length <= 1)
        {
            return;
        }

        const tabInfos = [{ key: ALL_GROUP, label: "Tất cả" }];
        groupNames.forEach(function (groupName)
        {
            tabInfos.push({ key: groupName, label: groupName });
        });

        tabInfos.forEach(function (tabInfo)
        {
            const tabButton = document.createElement("button");
            tabButton.textContent = tabInfo.label;
            tabButton.dataset.group = tabInfo.key;
            if (tabInfo.key === currentGroup)
            {
                tabButton.classList.add("active");
            }
            tabButton.addEventListener("click", function ()
            {
                currentGroup = tabInfo.key;
                groupTabs.querySelectorAll("button").forEach(function (otherButton)
                {
                    otherButton.classList.toggle("active", otherButton === tabButton);
                });
                refreshVisibleItems();
            });
            groupTabs.appendChild(tabButton);
        });
    }

    function renderGrid()
    {
        gridElement.innerHTML = "";

        visibleItems.forEach(function (item, index)
        {
            const cardButton = document.createElement("button");
            cardButton.className = "card";
            cardButton.title = item.name;

            const thumbImg = document.createElement("img");
            thumbImg.loading = "lazy";
            thumbImg.src = item.thumb;
            thumbImg.alt = item.name;
            thumbImg.style.setProperty("--ratio", item.w + " / " + item.h);

            const captionText = document.createElement("div");
            captionText.className = "caption";
            captionText.textContent = item.name;

            cardButton.appendChild(thumbImg);
            cardButton.appendChild(captionText);
            cardButton.addEventListener("click", function ()
            {
                openLightbox(index);
            });

            gridElement.appendChild(cardButton);
        });

        emptyText.hidden = visibleItems.length > 0;
        infoText.textContent = visibleItems.length + " / " + allItems.length + " ảnh · cập nhật " + formatDate(galleryData.generatedAt);
    }

    function formatDate(isoText)
    {
        if (!isoText)
        {
            return "?";
        }
        const date = new Date(isoText);
        return date.toLocaleString("vi-VN");
    }

    // ---------- Xem ảnh lớn ----------

    function openLightbox(index)
    {
        if (index < 0 || index >= visibleItems.length)
        {
            return;
        }

        lightboxIndex = index;
        const item = visibleItems[index];

        lightboxImg.src = item.img;
        lightboxImg.alt = item.name;
        lightboxText.textContent = item.group + " / " + item.name + "  (" + (index + 1) + "/" + visibleItems.length + ")";
        downloadLink.href = item.img;
        downloadLink.download = item.name + ".jpg";
        lightbox.hidden = false;
        history.replaceState(null, "", "#" + encodeURIComponent(item.id));

        // Tải trước ảnh kế tiếp cho mượt
        if (index + 1 < visibleItems.length)
        {
            const preloadImg = new Image();
            preloadImg.src = visibleItems[index + 1].img;
        }
    }

    function closeLightbox()
    {
        lightbox.hidden = true;
        lightboxImg.src = "";
        lightboxIndex = -1;
        history.replaceState(null, "", location.pathname + location.search);
    }

    function stepLightbox(step)
    {
        const nextIndex = lightboxIndex + step;
        if (nextIndex >= 0 && nextIndex < visibleItems.length)
        {
            openLightbox(nextIndex);
        }
    }

    // Mở thẳng ảnh khi link có dạng ...#<id>
    function openFromHash()
    {
        if (location.hash.length <= 1)
        {
            return;
        }
        const itemId = decodeURIComponent(location.hash.substring(1));
        const index = visibleItems.findIndex(function (item)
        {
            return item.id === itemId;
        });
        if (index >= 0)
        {
            openLightbox(index);
        }
    }

    // ---------- Sự kiện ----------

    searchInput.addEventListener("input", refreshVisibleItems);
    sortSelect.addEventListener("change", refreshVisibleItems);

    document.getElementById("closeButton").addEventListener("click", closeLightbox);
    document.getElementById("prevButton").addEventListener("click", function () { stepLightbox(-1); });
    document.getElementById("nextButton").addEventListener("click", function () { stepLightbox(1); });

    lightbox.addEventListener("click", function (event)
    {
        // Bấm vào nền tối thì đóng
        if (event.target === lightbox)
        {
            closeLightbox();
        }
    });

    copyLinkButton.addEventListener("click", function ()
    {
        navigator.clipboard.writeText(location.href).then(function ()
        {
            copyLinkButton.textContent = "Đã copy!";
            setTimeout(function () { copyLinkButton.textContent = "Copy link"; }, 1200);
        });
    });

    document.addEventListener("keydown", function (event)
    {
        if (lightbox.hidden)
        {
            return;
        }
        if (event.key === "Escape")
        {
            closeLightbox();
        }
        else if (event.key === "ArrowLeft")
        {
            stepLightbox(-1);
        }
        else if (event.key === "ArrowRight")
        {
            stepLightbox(1);
        }
    });

    // Vuốt trái/phải trên điện thoại
    let touchStartX = 0;
    lightbox.addEventListener("touchstart", function (event)
    {
        touchStartX = event.changedTouches[0].clientX;
    });
    lightbox.addEventListener("touchend", function (event)
    {
        const deltaX = event.changedTouches[0].clientX - touchStartX;
        if (Math.abs(deltaX) < 50)
        {
            return;
        }
        if (deltaX < 0)
        {
            stepLightbox(1);
        }
        else
        {
            stepLightbox(-1);
        }
    });

    // ---------- Khởi động ----------

    renderGroupTabs();
    refreshVisibleItems();
    openFromHash();
})();
