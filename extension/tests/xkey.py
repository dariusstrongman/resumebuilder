# Presses real keys in the test display, for Chrome's own permission question (python3 -m pip install python-xlib)
import sys, time
from Xlib import X, XK, display
from Xlib.ext import xtest
d = display.Display()
for name in sys.argv[1:]:
    code = d.keysym_to_keycode(XK.string_to_keysym(name))
    xtest.fake_input(d, X.KeyPress, code); xtest.fake_input(d, X.KeyRelease, code); d.sync(); time.sleep(.15)
