package app.lifehabits;

import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;
import androidx.annotation.RequiresApi;

/** Android Quick Settings tile: +1 glass of water straight from the notification shade. */
@RequiresApi(api = Build.VERSION_CODES.N)
public class LifeQuickTileService extends TileService {

    @Override
    public void onStartListening() {
        Tile tile = getQsTile();
        if (tile != null) {
            tile.setLabel("+1 water");
            tile.setState(Tile.STATE_ACTIVE);
            tile.updateTile();
        }
    }

    @Override
    public void onClick() {
        QuickStore.addWater(this, QuickStore.today());
        Tile tile = getQsTile();
        if (tile != null) {
            tile.setLabel("+1 saved!");
            tile.updateTile();
        }
    }
}
